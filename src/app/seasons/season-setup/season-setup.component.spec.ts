import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { SeasonSetupComponent } from './season-setup.component';
import { SeasonsService } from '../seasons.service';
import { OfficersService } from '../../officers/officers.service';
import { GolfersService } from '../../golfers/golfers.service';
import { NotificationService } from '../../notifications/notification.service';
import { Season } from '../../shared/season.model';
import { Committee, Officer } from '../../shared/officer.model';
import { Golfer, GolferAffiliation } from '../../shared/golfer.model';
import {
  FakeRequestState,
  apiError,
  fakeRequestState,
  fakeSeasonsService,
  mockNotificationService,
  stubResizeObserver,
} from 'src/app/testing/component-testing';

describe('SeasonSetupComponent', () => {
  let fixture: ComponentFixture<SeasonSetupComponent>;
  let component: SeasonSetupComponent;
  let seasonsService: ReturnType<typeof fakeSeasonsService>;
  let officers: FakeRequestState<Officer[]>;
  let officersService: Record<
    'getOfficersList' | 'createOfficer' | 'updateOfficer',
    ReturnType<typeof vi.fn>
  >;
  let golfers: FakeRequestState<Golfer[]>;
  let notifications: ReturnType<typeof mockNotificationService>;

  const seasons = [
    { year: 2025, is_active: false },
    { year: 2027, is_active: false },
    { year: 2026, is_active: true },
  ] as Season[];
  const alice: Golfer = {
    id: 1,
    name: 'Alice',
    affiliation: GolferAffiliation.APL_EMPLOYEE,
    email: 'alice@example.com',
    phone: '555-0001',
  };

  beforeAll(() => stubResizeObserver());

  beforeEach(() => {
    seasonsService = fakeSeasonsService(seasons);
    seasonsService.createSeason.mockReturnValue(of({ year: 2028 }));
    seasonsService.setActiveSeason.mockReturnValue(of({ year: 2027 }));
    officers = fakeRequestState({ loading: false });
    officersService = {
      getOfficersList: vi.fn(() => officers.respond([])),
      createOfficer: vi.fn(() => of({})),
      updateOfficer: vi.fn(() => of({})),
    };
    golfers = fakeRequestState();
    notifications = mockNotificationService();

    TestBed.configureTestingModule({
      imports: [SeasonSetupComponent],
      providers: [
        provideRouter([]),
        { provide: SeasonsService, useValue: seasonsService },
        {
          provide: OfficersService,
          useValue: { ...officersService, officers: officers.state },
        },
        {
          provide: GolfersService,
          useValue: { getAllGolfers: vi.fn(), allGolfers: golfers.state },
        },
        { provide: NotificationService, useValue: notifications },
      ],
    });
    fixture = TestBed.createComponent(SeasonSetupComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    golfers.respond([alice]);
  });

  describe('seasons', () => {
    it('lists seasons newest first and shows officers for the active one', () => {
      expect(component.seasons().map((s) => s.year)).toEqual([2027, 2026, 2025]);
      expect(component.selectedYearForOfficers()).toBe(2026);
      expect(officersService.getOfficersList).toHaveBeenCalledWith(2026);
      expect(component.seasonList.loading()).toBe(false);
    });

    it('defaults the new season to next year', () => {
      expect(component.newSeasonYear).toBe(new Date().getFullYear() + 1);
    });

    it('creates a season (the service refreshes the list itself)', () => {
      component.newSeasonYear = 2028;
      component.onCreateSeason();
      expect(seasonsService.createSeason).toHaveBeenCalledWith(2028);
      expect(notifications.showSuccess).toHaveBeenCalledWith('Success', 'Season 2028 created');
      expect(seasonsService.getSeasons).toHaveBeenCalledTimes(1);
    });

    it('does not create a season that already exists, and says so', () => {
      component.newSeasonYear = 2026;
      fixture.detectChanges();
      component.onCreateSeason();
      expect(seasonsService.createSeason).not.toHaveBeenCalled();
      expect(fixture.nativeElement.textContent).toContain('2026 already exists.');
    });

    it('does not create a season without a year', () => {
      component.newSeasonYear = 0;
      component.onCreateSeason();
      expect(seasonsService.createSeason).not.toHaveBeenCalled();
    });

    it('leaves a failed season creation to the interceptor', () => {
      seasonsService.createSeason.mockReturnValue(throwError(() => apiError('Season exists')));
      component.onCreateSeason();
      expect(notifications.showError).not.toHaveBeenCalled();
      expect(notifications.showSuccess).not.toHaveBeenCalled();
    });

    it('activates a season', () => {
      component.onSetActiveSeason(2027);
      expect(seasonsService.setActiveSeason).toHaveBeenCalledWith(2027);
      expect(notifications.showSuccess).toHaveBeenCalledWith(
        'Success',
        'Season 2027 is now active',
      );
    });
  });

  describe('officers', () => {
    it('opens a blank officer for the selected year on the league committee', () => {
      component.showAddOfficerDialog();
      expect(component.displayOfficerDialog).toBe(true);
      expect(component.editingOfficer).toBeNull();
      expect(component.newOfficer).toEqual({ year: 2026, committee: Committee.LEAGUE });
    });

    it.each<[Partial<Officer>, string]>([
      [{ name: 'Sam' }, 'no role'],
      [{ role: 'President' }, 'no name or golfer'],
    ])('rejects an officer with %j (%s) and says what is missing', async (officer) => {
      component.showAddOfficerDialog();
      Object.assign(component.newOfficer, officer);
      fixture.detectChanges();
      await fixture.whenStable();
      expect(document.body.textContent).not.toContain('Enter a role.'); // not before Save

      component.onSaveOfficer();
      fixture.detectChanges();
      expect(officersService.createOfficer).not.toHaveBeenCalled();
      expect(component.officerErrors.length).toBe(1);
      expect(document.body.querySelector('[aria-live="polite"]')?.textContent).toContain(
        component.officerErrors[0],
      );
    });

    it("fills a linked golfer's contact details and creates the officer", () => {
      component.showAddOfficerDialog();
      Object.assign(component.newOfficer, { role: 'President', golfer_id: 1 });

      component.onSaveOfficer();

      expect(officersService.createOfficer).toHaveBeenCalledWith({
        year: 2026,
        committee: Committee.LEAGUE,
        role: 'President',
        golfer_id: 1,
        name: 'Alice',
        email: 'alice@example.com',
        phone: '555-0001',
      });
      expect(component.displayOfficerDialog).toBe(false);
    });

    it('updates an existing officer', () => {
      const officer = { id: 9, year: 2026, role: 'Treasurer', name: 'Sam' } as Officer;
      component.showEditOfficerDialog(officer);
      component.newOfficer.role = 'Secretary';
      component.onSaveOfficer();
      expect(officersService.updateOfficer).toHaveBeenCalledWith(
        9,
        expect.objectContaining({ role: 'Secretary', name: 'Sam' }),
      );
      expect(officer.role).toBe('Treasurer'); // edits a copy until saved
    });

    it('keeps the dialog open when saving fails', () => {
      officersService.createOfficer.mockReturnValue(throwError(() => apiError('Duplicate role')));
      component.showAddOfficerDialog();
      Object.assign(component.newOfficer, { role: 'President', name: 'Sam' });
      component.onSaveOfficer();
      expect(notifications.showError).not.toHaveBeenCalled(); // the interceptor shows it
      expect(component.displayOfficerDialog).toBe(true);
    });
  });

  // PrimeNG 22 ignores legacy pTemplate="..." templates, which left these tables blank (#287)
  describe('rendering', () => {
    it('shows skeleton rows while the seasons first load, then the seasons (#283)', () => {
      seasonsService.start();
      fixture.detectChanges();

      const el = fixture.nativeElement as HTMLElement;
      const seasonsTable = el.querySelector('p-table')!;
      expect(seasonsTable.querySelector('[aria-label="Loading seasons"]')).not.toBeNull();
      expect(seasonsTable.querySelector('.p-datatable-mask')).toBeNull();

      seasonsService.respond(seasons);
      fixture.detectChanges();
      expect(seasonsTable.querySelector('[aria-label="Loading seasons"]')).toBeNull();
      expect(seasonsTable.querySelectorAll('tbody tr').length).toBe(3);
    });

    it('shows an error with Retry in the seasons table when they fail to load', () => {
      seasonsService.start();
      seasonsService.fail();
      fixture.detectChanges();

      const seasonsTable = (fixture.nativeElement as HTMLElement).querySelector('p-table')!;
      const alert = seasonsTable.querySelector('[role="alert"]')!;
      expect(alert.textContent).toContain("Couldn't load seasons");
      (alert.querySelector('button') as HTMLButtonElement).click();
      expect(seasonsService.seasons.retry).toHaveBeenCalled();
      seasonsService.respond(seasons);
      fixture.detectChanges();
      expect(seasonsTable.querySelectorAll('tbody tr').length).toBe(3);
    });

    it('shows an error with Retry in the officers table when they fail to load', () => {
      officers.fail();
      fixture.detectChanges();
      const officersTable = (fixture.nativeElement as HTMLElement).querySelectorAll('p-table')[1];
      expect(officersTable.querySelector('[role="alert"]')?.textContent).toContain(
        "Couldn't load officers",
      );
    });

    it('renders a row for each season in the seasons table', () => {
      fixture.detectChanges();
      const seasonsTable = (fixture.nativeElement as HTMLElement).querySelector('p-table')!;
      const rows = Array.from(seasonsTable.querySelectorAll('tbody tr'));
      expect(rows.map((r) => r.querySelector('td')?.textContent?.trim())).toEqual([
        '2027',
        '2026',
        '2025',
      ]);
    });

    it("renders the officer dialog's Cancel and Save buttons", async () => {
      component.showAddOfficerDialog();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      const buttons = Array.from(document.body.querySelectorAll('button')).map((b) =>
        b.textContent?.trim(),
      );
      expect(buttons).toContain('Cancel');
      expect(buttons).toContain('Save');
    });
  });
});
