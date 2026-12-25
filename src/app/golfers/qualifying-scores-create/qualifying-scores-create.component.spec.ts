import { ChangeDetectorRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { QualifyingScoresCreateComponent } from './qualifying-scores-create.component';
import { RoundEntryData } from './qualifying-round-entry/qualifying-round-entry.component';
import { GolfersService } from '../golfers.service';
import { NotificationService } from 'src/app/notifications/notification.service';
import { Golfer, GolferAffiliation } from 'src/app/shared/golfer.model';
import { QualifyingScoreType } from 'src/app/shared/qualifying-score.model';
import {
  FakeRequestState,
  apiError,
  fakeRequestState,
  mockNotificationService,
  stubResizeObserver,
} from 'src/app/testing/component-testing';

describe('QualifyingScoresCreateComponent', () => {
  let fixture: ComponentFixture<QualifyingScoresCreateComponent>;
  let component: QualifyingScoresCreateComponent;
  let golfers: FakeRequestState<Golfer[]>;
  let golfersService: {
    allGolfers: FakeRequestState<Golfer[]>['state'];
    getAllGolfers: ReturnType<typeof vi.fn>;
    postQualifyingRound: ReturnType<typeof vi.fn>;
    postOfficialHandicapIndex: ReturnType<typeof vi.fn>;
  };
  let notifications: ReturnType<typeof mockNotificationService>;

  const newGolfer: Golfer = { id: 4, name: 'Dana', affiliation: GolferAffiliation.APL_EMPLOYEE };

  const roundData = (score: number): RoundEntryData => ({
    date_played: new Date(2027, 0, 15),
    course_name: 'Oak Hill',
    track_name: 'Front',
    tee_name: 'Blue',
    tee_gender: 'MENS',
    tee_rating: 35.5,
    tee_slope: 120,
    comment: '',
    holes: Array.from({ length: 9 }, () => ({ par: 4, score })),
  });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-07-04T15:00:00Z'));

    golfers = fakeRequestState();
    golfersService = {
      allGolfers: golfers.state,
      getAllGolfers: vi.fn(),
      postQualifyingRound: vi.fn((round) => of(round)),
      postOfficialHandicapIndex: vi.fn(() => of([{}, {}])),
    };
    notifications = mockNotificationService();
    stubResizeObserver();
    TestBed.configureTestingModule({
      imports: [QualifyingScoresCreateComponent],
      providers: [
        { provide: GolfersService, useValue: golfersService },
        { provide: NotificationService, useValue: notifications },
        provideRouter([]),
      ],
    });
    fixture = TestBed.createComponent(QualifyingScoresCreateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    golfers.respond([newGolfer]);
  });

  afterEach(() => vi.useRealTimers());

  it('loads the golfer list', () => {
    expect(golfersService.getAllGolfers).toHaveBeenCalled();
    expect(component.golferOptions()).toEqual([newGolfer]);
  });

  it('knows when the selected golfer already has a handicap', () => {
    component.selectedGolfer = newGolfer;
    expect(component.hasHandicap).toBe(false);
    component.selectedGolfer = { ...newGolfer, handicap_index: 12.3 };
    expect(component.hasHandicap).toBe(true);
  });

  describe('the page', () => {
    const el = () => fixture.nativeElement as HTMLElement;
    const headings = () =>
      Array.from(el().querySelectorAll('h2')).map((h) => h.textContent?.trim());
    const submit = () =>
      Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find(
        (b) => b.textContent?.trim() === 'Submit',
      );
    const pick = (golfer: Golfer) => {
      component.selectedGolfer = golfer;
      component.resetRounds();
      fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck();
      fixture.detectChanges();
    };

    it('asks for a golfer first, without a Submit button', () => {
      expect(headings()).toEqual(['Pick a golfer']);
      expect(submit()).toBeUndefined();
    });

    it("shows a golfer's index instead of the form when they have one", () => {
      pick({ ...newGolfer, handicap_index: 12.3 });
      expect(headings()).toEqual(['Dana']);
      expect(el().textContent).toContain('12.3');
      expect(submit()).toBeUndefined();
      expect(component.tabs).toEqual([]);
    });

    it('shows both rounds side by side, with a tab each on phones', () => {
      pick(newGolfer);
      expect(headings()).toEqual(['Round 1', 'Round 2']);
      expect(component.tabs.map((t) => t.label)).toEqual(['Round 1', 'Round 2']);
      expect(submit()?.disabled).toBe(true);
      expect(el().textContent).toContain('Enter both rounds');
    });

    it('says how far the rounds are, and enables Submit once both are complete', () => {
      pick(newGolfer);
      component.onRound2StatusChange({ isValid: true, data: roundData(5) });
      expect(component.roundsStatus).toBe('Round 2 complete');
      expect(component.canSubmit).toBe(false);
      component.onRound1StatusChange({ isValid: true, data: roundData(5) });
      expect(component.roundsStatus).toBe('Both rounds complete');
      expect(component.canSubmit).toBe(true);
    });

    it('starts the rounds again for another golfer', () => {
      pick(newGolfer);
      component.onRound1StatusChange({ isValid: true, data: roundData(5) });
      component.onRound2StatusChange({ isValid: true, data: roundData(5) });
      pick({ ...newGolfer, id: 5, name: 'Emery' });
      expect(component.canSubmit).toBe(false);
    });

    it('switches to the official index form', () => {
      pick(newGolfer);
      component.qualifyingScoreType = QualifyingScoreType.OFFICIAL_HANDICAP_INDEX;
      fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck();
      fixture.detectChanges();
      expect(component.qualifyingScoreType).toBe(QualifyingScoreType.OFFICIAL_HANDICAP_INDEX);
      expect(headings()).toEqual(['Official handicap index']);
      expect(el().querySelector('#handicapIndex')).not.toBeNull();
      expect(component.canSubmit).toBe(false);
      component.officialHandicapIndex = 12.4;
      expect(component.canSubmit).toBe(true);
    });
  });

  it('does nothing without a selected golfer', () => {
    component.officialHandicapIndex = 10;
    component.onSubmit();
    expect(golfersService.postOfficialHandicapIndex).not.toHaveBeenCalled();
  });

  describe('official handicap index', () => {
    beforeEach(() => {
      component.selectedGolfer = newGolfer;
      component.qualifyingScoreType = QualifyingScoreType.OFFICIAL_HANDICAP_INDEX;
    });

    it('needs an index', () => {
      component.onSubmit();
      expect(golfersService.postOfficialHandicapIndex).not.toHaveBeenCalled();
    });

    it('posts the index once, with the calendar day: the server splits and dates it', () => {
      component.officialHandicapIndex = 12.4;
      component.officialDatePlayed = new Date(2027, 6, 1, 23, 30);
      component.officialComment = 'GHIN';

      component.onSubmit();

      expect(golfersService.postOfficialHandicapIndex).toHaveBeenCalledExactlyOnceWith({
        golfer_id: 4,
        handicap_index: 12.4,
        date_played: '2027-07-01',
        comment: 'GHIN',
      });
    });

    it('confirms, clears the form and refreshes golfers on success', () => {
      component.officialHandicapIndex = 10;
      component.onSubmit();
      expect(notifications.showSuccess).toHaveBeenCalledWith(
        'Success',
        'Successfully added qualifying scores for Dana',
      );
      expect(component.selectedGolfer).toBeNull();
      expect(component.officialHandicapIndex).toBeNull();
      expect(golfersService.getAllGolfers).toHaveBeenCalledTimes(2);
    });

    it('keeps the form when posting fails', () => {
      golfersService.postOfficialHandicapIndex.mockReturnValueOnce(
        throwError(() => apiError('nope')),
      );
      component.officialHandicapIndex = 10;
      component.onSubmit();
      expect(notifications.showError).not.toHaveBeenCalled(); // the interceptor shows it
      expect(component.selectedGolfer).toBe(newGolfer);
    });
  });

  describe('qualifying rounds', () => {
    beforeEach(() => {
      component.selectedGolfer = newGolfer;
      component.qualifyingScoreType = QualifyingScoreType.QUALIFYING_ROUND;
    });

    it('needs both rounds to be valid', () => {
      component.onRound1StatusChange({ isValid: true, data: roundData(5) });
      expect(component.isQualifyingRoundValid).toBe(false);
      component.onSubmit();
      expect(golfersService.postQualifyingRound).not.toHaveBeenCalled();
    });

    it('posts each round as played: the server computes the differentials', () => {
      component.onRound1StatusChange({ isValid: true, data: roundData(5) });
      component.onRound2StatusChange({ isValid: true, data: roundData(6) });
      expect(component.isQualifyingRoundValid).toBe(true);

      component.onSubmit();

      const posted = golfersService.postQualifyingRound.mock.calls.map((c) => c[0]);
      expect(posted).toEqual([
        expect.objectContaining({
          golfer_id: 4,
          date_played: '2027-01-15',
          course_name: 'Oak Hill',
          tee_rating: 35.5,
          tee_slope: 120,
        }),
        expect.objectContaining({ golfer_id: 4 }),
      ]);
      expect(posted[0].holes[0]).toEqual({ par: 4, gross_score: 5 });
      expect(posted[1].holes[0]).toEqual({ par: 4, gross_score: 6 });
      expect(posted[0]).not.toHaveProperty('score_differential');
      expect(notifications.showSuccess).toHaveBeenCalled();
    });

    it('warns that the first round was saved when only the second fails', () => {
      golfersService.postQualifyingRound
        .mockReturnValueOnce(of({}))
        .mockReturnValueOnce(throwError(() => apiError('nope')));
      component.onRound1StatusChange({ isValid: true, data: roundData(5) });
      component.onRound2StatusChange({ isValid: true, data: roundData(6) });
      component.onSubmit();
      expect(notifications.showWarning).toHaveBeenCalledWith(
        'Partly saved',
        expect.stringContaining('first qualifying round was saved'),
        10000,
      );
      expect(component.selectedGolfer).toBe(newGolfer); // kept, to add the second round again
    });
  });
});
