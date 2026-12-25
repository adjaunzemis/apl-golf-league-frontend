import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * A hole's score in a square, marked against par: circled under par (shaded two under or more),
 * boxed over par, crosshatched two over or more. Used on the team page's rounds (#394) and the
 * tournament scorecard (#398).
 */
@Component({
  selector: 'app-hole-score',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'marks()' },
  template: `{{ score() }}`,
  styleUrl: './hole-score.component.css',
})
export class HoleScoreComponent {
  /** Nothing shows without a score. */
  readonly score = input<number | null>();
  readonly par = input.required<number>();

  protected readonly marks = computed(() => {
    const score = this.score();
    if (score === null || score === undefined) {
      return 'score';
    }
    const toPar = score - this.par();
    return [
      'score',
      toPar < 0 ? 'circle' : '',
      toPar > 0 ? 'box' : '',
      toPar <= -2 ? 'eagle' : '',
      toPar >= 2 ? 'crosshatch' : '',
    ]
      .filter(Boolean)
      .join(' ');
  });
}
