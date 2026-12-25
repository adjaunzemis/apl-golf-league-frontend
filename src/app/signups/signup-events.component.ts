import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Tag } from 'primeng/tag';

import { CardListSkeletonComponent } from '../shared/skeleton/card-list-skeleton.component';
import { SectionErrorComponent } from '../shared/section-error/section-error.component';
import { SIGNUP_STATUS, SignupEvent, signupParams } from './signups';

/**
 * The events to sign up for (#397): logo, name, where and when, and whether sign-ups are open.
 * An event is a link that puts it in the URL; one that isn't open is a link only for its editors.
 */
@Component({
  selector: 'app-signup-events',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, RouterLink, Tag, CardListSkeletonComponent, SectionErrorComponent],
  host: { class: 'block' },
  template: `
    @if (error()) {
      <app-section-error [message]="errorMessage()" (retry)="retry.emit()" />
    } @else if (events(); as events) {
      <ul>
        @for (event of events; track event.id) {
          <li class="border-t border-surface first:border-t-0">
            @if (event.status === 'open' || canEdit()) {
              <a
                class="flex items-center gap-3 px-4 py-3 hover:bg-emphasis"
                [class.bg-highlight]="event.id === selectedId()"
                [attr.aria-current]="event.id === selectedId() ? 'true' : null"
                routerLink="."
                [queryParams]="params(event)"
              >
                <ng-container *ngTemplateOutlet="row; context: { $implicit: event }" />
              </a>
            } @else {
              <div class="flex items-center gap-3 px-4 py-3 text-muted-color">
                <ng-container *ngTemplateOutlet="row; context: { $implicit: event }" />
              </div>
            }
          </li>
        } @empty {
          <li class="px-4 pb-4 text-sm text-muted-color">No {{ noun() }}s this season.</li>
        }
      </ul>
    } @else {
      <app-card-list-skeleton [count]="4" [label]="'Loading ' + noun() + 's'" />
    }

    <ng-template #row let-event>
      <div class="w-12 shrink-0">
        @if (event.logo) {
          <img class="course-logo h-10 object-contain" [src]="'assets/' + event.logo" alt="" />
        }
      </div>
      <div class="min-w-0 flex-1">
        <div class="font-semibold text-color">{{ event.name }}</div>
        <div class="truncate text-sm text-muted-color">{{ event.summary }}</div>
        <div class="text-sm text-muted-color">{{ event.window }}</div>
      </div>
      @let tag = statusTag(event);
      <p-tag [value]="tag.label" [severity]="tag.severity" />
    </ng-template>
  `,
})
export class SignupEventsComponent {
  /** `undefined` while loading. */
  readonly events = input<SignupEvent[]>();
  readonly error = input(false);
  readonly retry = output();
  readonly noun = input('flight');
  readonly selectedId = input<number>();
  /** Editors can open an event whose sign-ups aren't open. */
  readonly canEdit = input(false);

  protected readonly errorMessage = computed(() => `Couldn't load ${this.noun()}s`);

  protected statusTag(event: SignupEvent) {
    return SIGNUP_STATUS[event.status];
  }

  protected params(event: SignupEvent) {
    return signupParams(event.kind, event.id);
  }
}
