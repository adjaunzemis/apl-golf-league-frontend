import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormArray, FormBuilder, Validators } from '@angular/forms';

import { signupWindowValidator } from '../date-validation';
import { Tee } from '../tee.model';
import {
  divisionGroup,
  formErrorCount,
  hasInvalid,
  syncAllTeeControls,
  teesFor,
  thingsToFix,
  toEasternTime,
} from './event-form';
import { FormSectionComponent } from './form-section.component';

const fb = new FormBuilder();
const tee = (id: number, gender: string) => ({ id, gender, name: `Tee ${id}` }) as Tee;

describe('event form helpers', () => {
  describe('divisions', () => {
    it('keeps tees off until the division has a gender and the course has tees', () => {
      let tees: Tee[] = [];
      const division = divisionGroup(fb, () => tees);
      expect(division.get('primary_tee_id')?.disabled).toBe(true);

      division.get('gender')?.setValue("Men's");
      expect(division.get('primary_tee_id')?.disabled).toBe(true); // no tees yet

      tees = [tee(1, "Men's")];
      syncAllTeeControls(new FormArray([division]), tees);
      expect(division.get('primary_tee_id')?.enabled).toBe(true);
    });

    it('clears the tees when the gender changes', () => {
      const tees = [tee(1, "Men's"), tee(2, "Ladies'")];
      const division = divisionGroup(fb, () => tees, {
        id: 4,
        name: 'Middle',
        gender: "Men's",
        primary_tee_id: 1,
        secondary_tee_id: 1,
      });
      division.get('gender')?.setValue("Ladies'");
      expect(division.get('primary_tee_id')?.value).toBeNull();
      expect(division.get('secondary_tee_id')?.value).toBeNull();
    });

    it("offers only the tees for the division's gender", () => {
      const tees = [tee(1, "Men's"), tee(2, "Ladies'")];
      expect(teesFor(tees, "Ladies'").map((t) => t.id)).toEqual([2]);
      expect(teesFor(tees, null)).toEqual([]);
    });
  });

  it('counts invalid enabled fields and a backwards sign-up window', () => {
    const form = fb.group(
      {
        name: ['', Validators.required],
        signup_start_date: [new Date(2027, 3, 2)],
        signup_stop_date: [new Date(2027, 3, 1)],
        divisions: fb.array([divisionGroup(fb, () => [])]),
      },
      { validators: signupWindowValidator },
    );
    // name, the division's name and gender (its tees are disabled), and the window
    expect(formErrorCount(form)).toBe(4);
    expect(thingsToFix(4)).toBe('4 things to fix');
    expect(thingsToFix(1)).toBe('1 thing to fix');
    expect(hasInvalid(form, ['name'])).toBe(true);
    expect(hasInvalid(form, ['signup_start_date'])).toBe(false);
  });

  it('sends the time picked as the same time in Eastern time', () => {
    const picked = new Date(2027, 3, 15, 8, 0);
    const sent = toEasternTime(picked);
    const eastern = sent.toLocaleString('en-US', {
      timeZone: 'America/New_York',
      hour: 'numeric',
      minute: '2-digit',
    });
    expect(eastern).toBe('8:00 AM');
  });
});

@Component({
  imports: [FormSectionComponent],
  template: `<app-form-section
    title="Dates"
    summary="Starts May 3"
    [invalid]="invalid()"
    [reveal]="reveal()"
  >
    <input aria-label="Field" />
  </app-form-section>`,
})
class HostComponent {
  readonly invalid = signal(false);
  readonly reveal = signal(false);
}

describe('FormSectionComponent', () => {
  const setup = () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const toggle = el.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
    const body = () => el.querySelector(`#${toggle.getAttribute('aria-controls')}`)!;
    return { fixture, el, toggle, body };
  };

  it('collapses to its summary on a phone, and opens on a tap', () => {
    const { fixture, toggle, body } = setup();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.textContent).toContain('Starts May 3');
    expect(body().classList).toContain('max-lg:hidden');

    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(body().classList).not.toContain('max-lg:hidden');
  });

  it('opens once Save reveals its errors, and can still be closed', () => {
    const { fixture, toggle } = setup();
    fixture.componentInstance.invalid.set(true);
    fixture.componentInstance.reveal.set(true);
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });
});
