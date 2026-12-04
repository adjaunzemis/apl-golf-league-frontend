import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { LowerCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CardModule } from 'primeng/card';
import { SkeletonModule } from 'primeng/skeleton';

import { GolferData } from 'src/app/shared/golfer.model';
import { Season } from 'src/app/shared/season.model';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-golfer-info',
  templateUrl: './golfer-info.component.html',
  styleUrl: './golfer-info.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LowerCasePipe, FormsModule, CardModule, SkeletonModule, SectionErrorComponent],
})
export class GolferInfoComponent {
  /** `undefined` while loading. */
  readonly golfer = input<GolferData>();
  readonly season = input<Season>();
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();
}
