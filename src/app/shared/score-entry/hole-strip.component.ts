import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

/** A hole in the strip: its number, a short mark under it, and the mark in words. */
export interface StripHole {
  number: number;
  mark: string;
  label: string;
}

/** A row of hole buttons for entry on a phone: the current one is filled, each shows a mark. */
@Component({
  selector: 'app-hole-strip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid grid-cols-9 gap-1" role="group" aria-label="Holes">
      @for (hole of holes(); track hole.number; let i = $index) {
        <button
          type="button"
          class="flex h-12 flex-col items-center justify-center rounded-md text-sm"
          [class]="i === current() ? 'bg-primary text-primary-contrast' : 'bg-emphasis'"
          [attr.aria-label]="'Hole ' + hole.number + (hole.label ? ', ' + hole.label : '')"
          [attr.aria-current]="i === current() ? 'step' : null"
          (click)="current.set(i)"
        >
          <span>{{ hole.number }}</span>
          <span class="text-xs" aria-hidden="true">{{ hole.mark }}</span>
        </button>
      }
    </div>
  `,
})
export class HoleStripComponent {
  readonly holes = input.required<StripHole[]>();
  /** The index of the hole being entered. */
  readonly current = model(0);
}
