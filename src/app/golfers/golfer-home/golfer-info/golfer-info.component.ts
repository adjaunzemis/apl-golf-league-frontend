import { Component, Input, ChangeDetectionStrategy, input } from '@angular/core';
import { LowerCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CardModule } from 'primeng/card';

import { GolferData } from 'src/app/shared/golfer.model';
import { Season } from 'src/app/shared/season.model';

@Component({
  selector: 'app-golfer-info',
  templateUrl: './golfer-info.component.html',
  styleUrl: './golfer-info.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LowerCasePipe, FormsModule, CardModule],
})
export class GolferInfoComponent {
  @Input({ required: true }) golfer!: GolferData;
  readonly season = input<Season>();
}
