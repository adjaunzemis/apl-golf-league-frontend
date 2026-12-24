import { Injectable, inject } from '@angular/core';
import { DialogService } from 'primeng/dynamicdialog';
import { formDialogConfig } from '../shared/form-dialog/form-dialog';

import { GolfersService } from './golfers.service';
import { NotificationService } from '../notifications/notification.service';
import { LoggerService } from 'src/app/shared/logger.service';

/**
 * "Register Golfer": opens the new-golfer dialog, then creates the golfer it returns and refreshes
 * the golfer list. The dialog is loaded on first use, so pages that only link to it stay small.
 *
 * Provide it beside the `DialogService` it uses: `providers: [DialogService, GolferRegistrationService]`.
 */
@Injectable()
export class GolferRegistrationService {
  private dialogService = inject(DialogService);
  private golfersService = inject(GolfersService);
  private notificationService = inject(NotificationService);
  private log = inject(LoggerService).scoped('GolferRegistrationService');

  async open(): Promise<void> {
    const { GolferCreateComponent } = await import('./golfer-create/golfer-create.component');
    const dialogRef = this.dialogService.open(
      GolferCreateComponent,
      formDialogConfig('Register golfer', '30rem'),
    );
    dialogRef?.onClose.subscribe((golferData) => {
      if (golferData === null || golferData === undefined) {
        return; // cancelled
      }
      this.golfersService
        .createGolfer(
          golferData.name,
          golferData.affiliation,
          golferData.email,
          golferData.phone !== '' ? golferData.phone : null,
        )
        .subscribe((result) => {
          this.log.info(`Registered golfer: ${result.name}`);
          this.notificationService.showSuccess(
            'Registered Golfer',
            `Successfully registered golfer: ${result.name}`,
            5000,
          );
          this.golfersService.getAllGolfers();
        });
    });
  }
}
