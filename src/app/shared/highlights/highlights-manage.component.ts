import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  signal,
} from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonDirective, ButtonLabel } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { Tag } from 'primeng/tag';
import { Textarea } from 'primeng/textarea';

import { HighlightsService } from 'src/app/highlights/highlights.service';
import { NotificationService } from 'src/app/notifications/notification.service';
import { HIGHLIGHT_MESSAGE_MAX_LENGTH, Highlight, HighlightScope } from '../highlight.model';
import { LoggerService } from '../logger.service';
import { HighlightContext } from './highlight-text';
import { highlightRows } from './highlights-list.component';

/**
 * Officers' highlights dialog (#479): write kudos for this page, and hide or show any highlight.
 * Only their own can be deleted: automatic ones come back when scores are recalculated, so they
 * are hidden instead.
 */
@Component({
  selector: 'app-highlights-manage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, DatePipe, ButtonDirective, ButtonLabel, Dialog, Tag, Textarea],
  template: `
    <p-dialog
      header="Highlights"
      appendTo="body"
      [visible]="visible()"
      (visibleChange)="visible.set($event)"
      [modal]="true"
      [draggable]="false"
      [style]="{ width: '40rem' }"
      [breakpoints]="{ '640px': '100vw' }"
      styleClass="max-sm:h-dvh max-sm:max-h-dvh max-sm:rounded-none"
    >
      <div class="flex flex-col gap-2">
        <label class="font-semibold" [for]="messageId">Kudos</label>
        <textarea
          pTextarea
          [id]="messageId"
          rows="2"
          class="w-full"
          [formControl]="message"
          [maxlength]="maxLength"
          placeholder="Closest to the pin on 7 this week: Jamie Ortiz"
        ></textarea>
        <div class="flex items-center gap-2">
          <span class="text-sm text-muted-color">
            Shown on this page, newest first. {{ message.value.length }}/{{ maxLength }}
          </span>
          <button
            pButton
            type="button"
            (click)="add()"
            class="ml-auto"
            [loading]="saving()"
            [disabled]="message.invalid || !scope()"
          >
            <span pButtonLabel>Add</span>
          </button>
        </div>
      </div>

      <ul class="mt-4">
        @for (row of rows(); track row.highlight.id) {
          <li
            class="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-surface py-2"
            [class.opacity-60]="row.highlight.hidden"
          >
            <p-tag
              class="w-20 justify-center text-xs"
              [value]="row.tag"
              [severity]="row.severity"
            />
            <span class="min-w-0 flex-1">
              {{ row.text }}
              <span class="text-sm text-muted-color">
                {{ row.highlight.occurred_on | date: 'MMM d' }}
                @if (row.highlight.hidden) {
                  · Hidden
                }
              </span>
            </span>
            <span class="flex gap-2">
              <button
                pButton
                type="button"
                class="m-0"
                [loading]="busyId() === row.highlight.id"
                [attr.aria-label]="(row.highlight.hidden ? 'Show ' : 'Hide ') + row.text"
                (click)="setHidden(row.highlight, !row.highlight.hidden)"
              >
                <span pButtonLabel>{{ row.highlight.hidden ? 'Show' : 'Hide' }}</span>
              </button>
              @if (row.highlight.source === 'Manual') {
                <button
                  pButton
                  type="button"
                  class="m-0"
                  severity="danger"
                  [disabled]="busyId() === row.highlight.id"
                  [attr.aria-label]="'Delete ' + row.text"
                  (click)="remove(row.highlight)"
                >
                  <span pButtonLabel>Delete</span>
                </button>
              }
            </span>
          </li>
        } @empty {
          <li class="border-t border-surface py-3 text-muted-color">No highlights yet</li>
        }
      </ul>
    </p-dialog>
  `,
})
export class HighlightsManageComponent {
  private readonly highlightsService = inject(HighlightsService);
  private readonly notificationService = inject(NotificationService);
  private readonly log = inject(LoggerService).scoped('HighlightsManageComponent');

  readonly visible = model(false);
  /** Every highlight of the page, hidden ones too. */
  readonly highlights = input<Highlight[]>();
  /** What a new highlight is about: this page's flight, golfer, team or season. */
  readonly scope = input<HighlightScope>();
  readonly context = input.required<HighlightContext>();

  protected readonly maxLength = HIGHLIGHT_MESSAGE_MAX_LENGTH;
  protected readonly messageId = `highlight-message-${nextId++}`;
  protected readonly message = new FormControl('', {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.maxLength(HIGHLIGHT_MESSAGE_MAX_LENGTH),
      Validators.pattern(/\S/),
    ],
  });
  protected readonly saving = signal(false);
  protected readonly busyId = signal<number | undefined>(undefined);

  protected readonly rows = computed(() => highlightRows(this.highlights() ?? [], this.context()));

  add(): void {
    const scope = this.scope();
    if (!scope || this.message.invalid) {
      return;
    }
    this.saving.set(true);
    this.highlightsService
      .createHighlight({ ...scope, message: this.message.value.trim() })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.message.reset();
          this.notificationService.showSuccess('Highlight added', 'It shows on this page now');
          this.highlightsService.refresh();
        },
        error: (error) => {
          this.saving.set(false);
          this.log.error('Unable to add highlight', error);
        },
      });
  }

  setHidden(highlight: Highlight, hidden: boolean): void {
    this.busyId.set(highlight.id);
    this.highlightsService.updateHighlight(highlight.id, { hidden }).subscribe({
      next: () => {
        this.busyId.set(undefined);
        this.highlightsService.refresh();
      },
      error: (error) => {
        this.busyId.set(undefined);
        this.log.error('Unable to update highlight', error);
      },
    });
  }

  remove(highlight: Highlight): void {
    this.busyId.set(highlight.id);
    this.highlightsService.deleteHighlight(highlight.id).subscribe({
      next: () => {
        this.busyId.set(undefined);
        this.highlightsService.refresh();
      },
      error: (error) => {
        this.busyId.set(undefined);
        this.log.error('Unable to delete highlight', error);
      },
    });
  }
}

let nextId = 0;
