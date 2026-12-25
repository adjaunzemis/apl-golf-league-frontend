import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Tag } from 'primeng/tag';

import { Highlight } from '../highlight.model';
import { SectionErrorComponent } from '../section-error/section-error.component';
import { CardListSkeletonComponent } from '../skeleton/card-list-skeleton.component';
import { HighlightContext, highlightSeverity, highlightTag, highlightText } from './highlight-text';

/** A highlight, worded for its page. */
export interface HighlightRow {
  highlight: Highlight;
  tag: string;
  severity: 'success' | 'info' | 'warn';
  text: string;
}

export function highlightRows(highlights: Highlight[], context: HighlightContext): HighlightRow[] {
  return highlights.map((highlight) => ({
    highlight,
    tag: highlightTag(highlight),
    severity: highlightSeverity(highlight),
    text: highlightText(highlight, context),
  }));
}

/**
 * A list of highlights (#479), newest first: a tag, the highlight in words and its date. Hidden
 * ones are left out. `limit` shows only the newest few, for a panel with a "See all".
 */
@Component({
  selector: 'app-highlights-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, Tag, CardListSkeletonComponent, SectionErrorComponent],
  template: `
    @if (rows(); as rows) {
      @if (rows.length > 0) {
        <ul>
          @for (row of rows; track row.highlight.id) {
            <li class="flex items-baseline gap-3 border-t border-surface px-4 py-2">
              <p-tag
                class="w-20 shrink-0 justify-center text-xs"
                [value]="row.tag"
                [severity]="row.severity"
              />
              <span class="min-w-0 flex-1">{{ row.text }}</span>
              <span class="shrink-0 text-sm text-muted-color">
                {{ row.highlight.occurred_on | date: 'MMM d' }}
              </span>
            </li>
          }
        </ul>
      } @else {
        <p class="border-t border-surface px-4 py-3 text-muted-color">{{ emptyMessage() }}</p>
      }
    } @else if (error()) {
      <app-section-error message="Couldn't load highlights" (retry)="retry.emit()" />
    } @else {
      <app-card-list-skeleton
        [count]="limit() ?? 3"
        [image]="false"
        [lines]="0"
        label="Loading highlights"
      />
    }
  `,
})
export class HighlightsListComponent {
  /** Newest first, as the API gives them; `undefined` while loading. */
  readonly highlights = input<Highlight[]>();
  readonly error = input(false);
  readonly context = input.required<HighlightContext>();
  /** Show only the newest few. */
  readonly limit = input<number>();
  readonly emptyMessage = input('No highlights yet');
  readonly retry = output();

  protected readonly rows = computed(() => {
    const highlights = this.highlights();
    if (!highlights) {
      return undefined;
    }
    const shown = highlights.filter((h) => !h.hidden);
    const limit = this.limit();
    return highlightRows(limit ? shown.slice(0, limit) : shown, this.context());
  });
}
