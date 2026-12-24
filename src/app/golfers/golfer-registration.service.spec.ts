import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { DialogService } from 'primeng/dynamicdialog';

import { GolferRegistrationService } from './golfer-registration.service';
import { GolfersService } from './golfers.service';
import { GolferCreateComponent } from './golfer-create/golfer-create.component';
import { NotificationService } from '../notifications/notification.service';
import { GolferAffiliation } from '../shared/golfer.model';
import { mockNotificationService } from '../testing/component-testing';

describe('GolferRegistrationService', () => {
  let service: GolferRegistrationService;
  let dialogService: { open: ReturnType<typeof vi.fn> };
  let golfersService: {
    createGolfer: ReturnType<typeof vi.fn>;
    getAllGolfers: ReturnType<typeof vi.fn>;
  };
  let notifications: ReturnType<typeof mockNotificationService>;
  let onClose: Subject<unknown>;

  beforeEach(() => {
    onClose = new Subject<unknown>();
    dialogService = { open: vi.fn(() => ({ onClose })) };
    golfersService = {
      createGolfer: vi.fn(() => of({ id: 9, name: 'New Golfer' })),
      getAllGolfers: vi.fn(),
    };
    notifications = mockNotificationService();
    TestBed.configureTestingModule({
      providers: [
        GolferRegistrationService,
        { provide: DialogService, useValue: dialogService },
        { provide: GolfersService, useValue: golfersService },
        { provide: NotificationService, useValue: notifications },
      ],
    });
    service = TestBed.inject(GolferRegistrationService);
  });

  it('opens the new-golfer dialog', async () => {
    await service.open();
    expect(dialogService.open).toHaveBeenCalledWith(
      GolferCreateComponent,
      expect.objectContaining({
        header: 'Register golfer',
        modal: true,
        breakpoints: { '640px': '100vw' },
      }),
    );
  });

  it('creates the golfer from the dialog result and refreshes the golfer list', async () => {
    await service.open();
    onClose.next({
      name: 'New Golfer',
      affiliation: GolferAffiliation.APL_RETIREE,
      email: 'n@example.com',
      phone: '',
    });

    expect(golfersService.createGolfer).toHaveBeenCalledWith(
      'New Golfer',
      GolferAffiliation.APL_RETIREE,
      'n@example.com',
      null,
    );
    expect(notifications.showSuccess).toHaveBeenCalledWith(
      'Registered Golfer',
      'Successfully registered golfer: New Golfer',
      5000,
    );
    expect(golfersService.getAllGolfers).toHaveBeenCalled();
  });

  it('does nothing when the dialog is cancelled', async () => {
    await service.open();
    onClose.next(undefined);
    expect(golfersService.createGolfer).not.toHaveBeenCalled();
  });
});
