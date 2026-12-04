import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { LowerCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CardModule } from 'primeng/card';
import { SkeletonModule } from 'primeng/skeleton';

import { GolferData } from 'src/app/shared/golfer.model';
import { Season } from 'src/app/shared/season.model';

@Component({
  selector: 'app-golfer-info',
  templateUrl: './golfer-info.component.html',
  styleUrl: './golfer-info.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LowerCasePipe, FormsModule, CardModule, SkeletonModule],
})
export class GolferInfoComponent {
  /** `undefined` while loading. */
  readonly golfer = input<GolferData>();
  readonly season = input<Season>();
}
