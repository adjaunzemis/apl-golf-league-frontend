import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { ButtonDirective, ButtonIcon, ButtonLabel } from 'primeng/button';
import { Popover } from 'primeng/popover';

let nextId = 0;

/**
 * A button that opens its content in a `p-popover` (#392): the details, officers and similar
 * header actions. It does what the popover alone doesn't: focus moves into the popover when it
 * opens and back to the button when it closes (Escape, a click outside, or the button again).
 *
 * ```html
 * <app-popover-button label="Course and tees" popoverLabel="Fairway Hills Golf Club">
 *   <app-event-details [details]="details()" [divisions]="divisions()" />
 * </app-popover-button>
 * ```
 */
@Component({
  selector: 'app-popover-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonDirective, ButtonIcon, ButtonLabel, Popover],
  host: { class: 'inline-block' },
  template: `
    <button
      #trigger
      pButton
      type="button"
      aria-haspopup="dialog"
      [attr.aria-expanded]="open()"
      [attr.aria-controls]="open() ? popoverId : null"
      (click)="popover.toggle($event)"
    >
      @if (icon(); as icon) {
        <i pButtonIcon [class]="icon"></i>
      }
      <span pButtonLabel>{{ label() }}</span>
    </button>
    <p-popover
      #popover
      [id]="popoverId"
      [ariaLabel]="popoverLabel() ?? label()"
      (onShow)="onShow()"
      (onHide)="onHide()"
    >
      <div
        #body
        class="max-h-[min(36rem,80dvh)] w-[min(32rem,calc(100vw-2rem))] overflow-y-auto outline-none"
        tabindex="-1"
      >
        <ng-content />
      </div>
    </p-popover>
  `,
})
export class PopoverButtonComponent {
  readonly label = input.required<string>();
  readonly icon = input<string>();
  /** The popover's name for screen readers; defaults to the button's label. */
  readonly popoverLabel = input<string>();

  protected readonly popoverId = `app-popover-${nextId++}`;
  protected readonly open = signal(false);

  private readonly popover = viewChild.required(Popover);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  // Not #content: p-popover takes a child named that as its content template
  private readonly body = viewChild<ElementRef<HTMLElement>>('body');

  /** Close it, e.g. after following a link inside it. */
  hide(): void {
    this.popover().hide();
  }

  protected onShow(): void {
    this.open.set(true);
    // After PrimeNG has placed the overlay
    setTimeout(() => this.body()?.nativeElement.focus());
  }

  protected onHide(): void {
    this.open.set(false);
    const active = document.activeElement;
    // Back to the button, unless the user has already moved focus somewhere else
    if (!active || active === document.body || this.body()?.nativeElement.contains(active)) {
      this.trigger().nativeElement.focus();
    }
  }
}
