import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Button } from 'primeng/button';

/** Says that scores saved on this device were put back on the card, with a way to start over. */
@Component({
  selector: 'app-draft-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, Button],
  template: `
    <div
      class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-3 py-1.5 text-sm bg-highlight text-color"
      role="status"
    >
      <i class="pi pi-history text-xs" aria-hidden="true"></i>
      <span class="flex-1">
        Restored {{ count() }} {{ count() === 1 ? 'score' : 'scores' }} saved on this device
        {{ savedAt() | date: 'EEE h:mm a' }}
      </span>
      <p-button label="Start over" [text]="true" size="small" (onClick)="discard.emit()" />
    </div>
  `,
})
export class DraftNoticeComponent {
  readonly count = input.required<number>();
  readonly savedAt = input.required<string>();
  /** Clear the restored scores and the saved draft. */
  readonly discard = output<void>();
}
