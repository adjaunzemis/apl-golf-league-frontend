import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';

import { UnpaidGolfers } from './payment-records';

/**
 * Confirms the reminder email to unpaid golfers (#413): how many it reaches, and who has no
 * email address, before the golfer's email app opens.
 */
@Component({
  selector: 'app-email-unpaid-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonModule, DialogModule],
  template: `
    <p-dialog
      [visible]="visible()"
      (visibleChange)="!$event && closed.emit()"
      [modal]="true"
      [draggable]="false"
      [resizable]="false"
      [style]="{ width: '30rem' }"
      [breakpoints]="{ '640px': '100vw' }"
      styleClass="max-sm:h-dvh max-sm:max-h-dvh max-sm:rounded-none"
    >
      <ng-template #header let-labelId="ariaLabelledBy">
        <h2 class="text-xl font-semibold" [id]="labelId">Email unpaid golfers</h2>
      </ng-template>

      @if (unpaidCount() === 0) {
        <p>Everyone has paid, or is exempt.</p>
      } @else {
        <dl class="flex flex-wrap gap-x-6 gap-y-2">
          <div class="border-l-2 border-surface pl-3">
            <dt class="text-sm text-muted-color">Unpaid</dt>
            <dd class="text-xl font-semibold">
              {{ unpaidCount() }} {{ unpaidCount() === 1 ? 'golfer' : 'golfers' }}
            </dd>
          </div>
          <div class="border-l-2 border-surface pl-3">
            <dt class="text-sm text-muted-color">Will be emailed</dt>
            <dd class="text-xl font-semibold">{{ golfers().withEmail.length }}</dd>
          </div>
          <div class="border-l-2 border-surface pl-3">
            <dt class="text-sm text-muted-color">No email address</dt>
            <dd class="text-xl font-semibold">{{ golfers().withoutEmail.length }}</dd>
          </div>
        </dl>
        @if (golfers().withoutEmail.length > 0) {
          <h3 class="mt-4 text-sm font-semibold">No email address</h3>
          <p class="text-sm text-muted-color">{{ withoutEmailNames() }}</p>
        }
        @if (golfers().withEmail.length > 0) {
          <p class="mt-4 text-sm text-muted-color">
            Your email app opens with every address in BCC, so golfers do not see each other.
          </p>
        } @else {
          <p class="mt-4 text-sm text-muted-color">None of them has an email address on file.</p>
        }
      }

      <ng-template #footer>
        <div class="flex w-full justify-end gap-2">
          <p-button label="Cancel" severity="secondary" (onClick)="closed.emit()" />
          <p-button
            label="Open email"
            [disabled]="golfers().withEmail.length === 0"
            (onClick)="send.emit()"
          />
        </div>
      </ng-template>
    </p-dialog>
  `,
})
export class EmailUnpaidDialogComponent {
  readonly visible = input(false);
  readonly golfers = input.required<UnpaidGolfers>();
  readonly send = output<void>();
  readonly closed = output<void>();

  protected readonly unpaidCount = computed(
    () => this.golfers().withEmail.length + this.golfers().withoutEmail.length,
  );
  protected readonly withoutEmailNames = computed(() =>
    this.golfers()
      .withoutEmail.map((p) => p.golfer_name)
      .join(', '),
  );
}
