import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  inject,
  input,
} from '@angular/core';
import { FormArray, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Button } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

import { Tee } from '../tee.model';
import { GENDER_OPTIONS, repaintOnFormEvents, teesFor } from './event-form';
import { showsError } from './field-error.component';

/**
 * A flight's or tournament's divisions as a small table of inputs (#415): name, gender and the
 * two tees, picked from the course's tees for that gender. Shared by both forms.
 */
@Component({
  selector: 'app-divisions-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Button, InputTextModule, SelectModule],
  host: { class: '@container block' },
  template: `
    <div
      class="hidden grid-cols-[minmax(7rem,1.3fr)_minmax(6rem,1fr)_minmax(7rem,1.3fr)_minmax(7rem,1.3fr)_2.5rem] gap-2 px-1 pb-1 text-[0.8125rem] font-medium text-muted-color @xl:grid"
      aria-hidden="true"
    >
      <span>Name</span><span>Gender</span><span>Primary tee</span><span>Secondary tee</span>
      <span class="sr-only">Remove</span>
    </div>
    <ul class="flex flex-col gap-3 @xl:gap-2">
      @for (division of groups(); track division; let i = $index) {
        <li
          class="grid grid-cols-2 gap-2 border-t border-surface pt-3 first:border-t-0 first:pt-0 @xl:grid-cols-[minmax(7rem,1.3fr)_minmax(6rem,1fr)_minmax(7rem,1.3fr)_minmax(7rem,1.3fr)_2.5rem] @xl:border-t-0 @xl:pt-0"
          [formGroup]="division"
        >
          <div class="col-span-2 flex flex-col @xl:col-span-1">
            <input
              pInputText
              formControlName="name"
              placeholder="Division name"
              [attr.aria-label]="'Division ' + (i + 1) + ' name'"
              [attr.aria-invalid]="shows(division, 'name')"
            />
          </div>
          <p-select
            [formControl]="$any(division.get('gender'))"
            [options]="genderOptions"
            optionLabel="label"
            optionValue="value"
            placeholder="Gender"
            [ariaLabel]="'Division ' + (i + 1) + ' gender'"
            appendTo="body"
          />
          <p-select
            class="col-start-1 @xl:col-start-auto"
            [formControl]="$any(division.get('primary_tee_id'))"
            [options]="teeOptions(division)"
            optionLabel="name"
            optionValue="id"
            placeholder="Primary tee"
            [ariaLabel]="'Division ' + (i + 1) + ' primary tee'"
            appendTo="body"
          />
          <p-select
            [formControl]="$any(division.get('secondary_tee_id'))"
            [options]="teeOptions(division)"
            optionLabel="name"
            optionValue="id"
            placeholder="Secondary tee"
            [ariaLabel]="'Division ' + (i + 1) + ' secondary tee'"
            appendTo="body"
          />
          <div class="col-span-2 flex justify-end @xl:col-span-1">
            @if (groups().length > 1) {
              <p-button
                icon="pi pi-times"
                [text]="true"
                [rounded]="true"
                severity="danger"
                [ariaLabel]="'Remove division ' + (division.get('name')?.value || i + 1)"
                (onClick)="divisions().removeAt(i)"
              />
            }
          </div>
          @if (missing(division); as missing) {
            <small class="col-span-2 text-sm text-red-600 @xl:col-span-5 dark:text-red-400">
              {{ missing }}
            </small>
          }
        </li>
      }
    </ul>
    @if (tees().length === 0) {
      <p class="mt-3 text-sm text-muted-color">Choose a course to pick each division's tees.</p>
    }
  `,
})
export class DivisionsTableComponent {
  readonly divisions = input.required<FormArray>();
  /** The course's tees; empty until a course is chosen and its tees have loaded. */
  readonly tees = input<Tee[]>([]);

  protected readonly genderOptions = GENDER_OPTIONS;

  constructor() {
    repaintOnFormEvents(this.divisions, inject(ChangeDetectorRef), inject(DestroyRef));
  }

  protected groups(): FormGroup[] {
    return this.divisions().controls as FormGroup[];
  }

  protected teeOptions(division: FormGroup): Tee[] {
    return teesFor(this.tees(), division.get('gender')?.value);
  }

  protected shows(division: FormGroup, control: string): boolean {
    return showsError(division.get(control));
  }

  /** What a touched division still needs, in one line under its row. */
  protected missing(division: FormGroup): string {
    const labels: Record<string, string> = {
      name: 'a name',
      gender: 'a gender',
      primary_tee_id: 'a primary tee',
      secondary_tee_id: 'a secondary tee',
    };
    const needs = Object.keys(labels)
      .filter((name) => this.shows(division, name))
      .map((name) => labels[name]);
    return needs.length > 0 ? `Needs ${needs.join(', ')}` : '';
  }
}
