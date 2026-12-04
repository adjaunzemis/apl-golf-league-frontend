import { Component, Input, ChangeDetectionStrategy, input, output } from '@angular/core';
import { DatePipe, LowerCasePipe } from '@angular/common';
import { CardModule } from 'primeng/card';
import { SkeletonModule } from 'primeng/skeleton';

import { TournamentInfo } from 'src/app/shared/tournament.model';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-tournament-info',
  templateUrl: './tournament-info.component.html',
  styleUrl: './tournament-info.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, LowerCasePipe, CardModule, SkeletonModule, SectionErrorComponent],
})
export class TournamentInfoComponent {
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  /** `undefined` while loading. */
  @Input() info: TournamentInfo | undefined;

  getAddressLine1(): string {
    if (!this.info?.address) {
      return '';
    }
    return this.info.address.split(',')[0];
  }

  getAddressLine2(): string {
    if (!this.info?.address) {
      return '';
    }
    return this.info.address.split(',').slice(1).join(', ');
  }

  getScoringModes(): string {
    const info = this.info;
    if (!info) {
      return '';
    }
    const modes: string[] = [];

    if (info.scramble) {
      modes.push('Shotgun');
    }
    if (info.scramble) {
      modes.push('Scramble');
    }
    if (info.shamble) {
      modes.push('Shamble');
    }
    if (info.bestball > 0) {
      if (info.bestball == 1) {
        modes.push('Best Ball');
      } else {
        modes.push(`Best Ball (${info.bestball})`);
      }
    }
    if (info.ryder_cup) {
      modes.push('Ryder Cup');
    }
    if (info.chachacha) {
      modes.push('Cha-Cha-Cha');
    }
    if (info.individual) {
      modes.push('Individual');
    }
    if (info.strokeplay) {
      modes.push('Strokeplay');
    }

    return modes.join(', ');
  }
}
