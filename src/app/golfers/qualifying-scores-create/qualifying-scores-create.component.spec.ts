import { ComponentFixture, TestBed } from '@angular/core/testing';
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
} from 'src/app/testing/component-testing';

describe('QualifyingScoresCreateComponent', () => {
  let fixture: ComponentFixture<QualifyingScoresCreateComponent>;
  let component: QualifyingScoresCreateComponent;
  let golfers: FakeRequestState<Golfer[]>;
  let golfersService: {
    allGolfers: FakeRequestState<Golfer[]>['state'];
    getAllGolfers: ReturnType<typeof vi.fn>;
    postQualifyingScore: ReturnType<typeof vi.fn>;
  };
  let notifications: ReturnType<typeof mockNotificationService>;

  const newGolfer: Golfer = { id: 4, name: 'Dana', affiliation: GolferAffiliation.APL_EMPLOYEE };

  const roundData = (score_differential: number | null): RoundEntryData => ({
    date_played: new Date(2027, 0, 15),
    course_name: 'Oak Hill',
    track_name: 'Front',
    tee_name: 'Blue',
    tee_gender: 'MENS',
    tee_rating: 35.5,
    tee_slope: 120,
    comment: '',
    holes: [],
    total_par: 36,
    total_score: 45,
    total_adjusted_score: 44,
    score_differential,
  });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-07-04T15:00:00Z'));

    golfers = fakeRequestState();
    golfersService = {
      allGolfers: golfers.state,
      getAllGolfers: vi.fn(),
      postQualifyingScore: vi.fn((score) => of(score)),
    };
    notifications = mockNotificationService();
    TestBed.configureTestingModule({
      imports: [QualifyingScoresCreateComponent],
      providers: [
        { provide: GolfersService, useValue: golfersService },
        { provide: NotificationService, useValue: notifications },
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

  it('does nothing without a selected golfer', () => {
    component.officialHandicapIndex = 10;
    component.onSubmit();
    expect(golfersService.postQualifyingScore).not.toHaveBeenCalled();
  });

  describe('official handicap index', () => {
    beforeEach(() => {
      component.selectedGolfer = newGolfer;
    });

    it('needs an index', () => {
      component.onSubmit();
      expect(golfersService.postQualifyingScore).not.toHaveBeenCalled();
    });

    it('posts two scores of half the index each, dated midnight Eastern', () => {
      component.officialHandicapIndex = 12.4;
      component.officialDatePlayed = new Date(2027, 6, 1); // summer: EDT, UTC-4
      component.officialComment = 'GHIN';

      component.onSubmit();

      expect(golfersService.postQualifyingScore).toHaveBeenCalledTimes(2);
      const [first] = golfersService.postQualifyingScore.mock.calls[0];
      expect(first).toEqual(
        expect.objectContaining({
          golfer_id: 4,
          year: 2027,
          type: QualifyingScoreType.OFFICIAL_HANDICAP_INDEX,
          score_differential: 6.2,
          comment: 'GHIN',
          date_played: new Date('2027-07-01T04:00:00Z'),
        }),
      );
      expect(golfersService.postQualifyingScore.mock.calls[1][0]).toEqual(first);
    });

    it('uses UTC-5 for a winter date', () => {
      component.officialHandicapIndex = 10;
      component.officialDatePlayed = new Date(2027, 0, 15);
      component.onSubmit();
      expect(golfersService.postQualifyingScore.mock.calls[0][0].date_played).toEqual(
        new Date('2027-01-15T05:00:00Z'),
      );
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

    it('stops after the first score fails', () => {
      golfersService.postQualifyingScore.mockReturnValueOnce(throwError(() => apiError('nope')));
      component.officialHandicapIndex = 10;
      component.onSubmit();
      expect(golfersService.postQualifyingScore).toHaveBeenCalledTimes(1);
      expect(notifications.showError).not.toHaveBeenCalled(); // the interceptor shows it
      expect(component.selectedGolfer).toBe(newGolfer);
    });

    it('warns that the first score was saved when only the second fails', () => {
      golfersService.postQualifyingScore
        .mockReturnValueOnce(of({}))
        .mockReturnValueOnce(throwError(() => apiError('nope')));
      component.officialHandicapIndex = 10;
      component.onSubmit();
      expect(notifications.showWarning).toHaveBeenCalledWith(
        'Partly saved',
        expect.stringContaining('first qualifying score was saved'),
        10000,
      );
      expect(notifications.showError).not.toHaveBeenCalled(); // the interceptor shows why
      expect(component.selectedGolfer).toBe(newGolfer); // kept, to add the second score again
    });
  });

  describe('qualifying rounds', () => {
    beforeEach(() => {
      component.selectedGolfer = newGolfer;
      component.qualifyingScoreType = QualifyingScoreType.QUALIFYING_ROUND;
    });

    it('needs both rounds to be valid', () => {
      component.onRound1StatusChange({ isValid: true, data: roundData(8.1) });
      expect(component.isQualifyingRoundValid).toBe(false);
      component.onSubmit();
      expect(golfersService.postQualifyingScore).not.toHaveBeenCalled();
    });

    it('needs a score differential for each round', () => {
      component.onRound1StatusChange({ isValid: true, data: roundData(8.1) });
      component.onRound2StatusChange({ isValid: true, data: roundData(null) });
      expect(component.isQualifyingRoundValid).toBe(false);
    });

    it('posts one score per round with its course details', () => {
      component.onRound1StatusChange({ isValid: true, data: roundData(8.1) });
      component.onRound2StatusChange({ isValid: true, data: roundData(9.4) });
      expect(component.isQualifyingRoundValid).toBe(true);

      component.onSubmit();

      expect(golfersService.postQualifyingScore.mock.calls.map((c) => c[0])).toEqual([
        expect.objectContaining({
          type: QualifyingScoreType.QUALIFYING_ROUND,
          score_differential: 8.1,
          course_name: 'Oak Hill',
          tee_par: 36,
          gross_score: 45,
          adjusted_gross_score: 44,
          date_played: new Date('2027-01-15T05:00:00Z'),
        }),
        expect.objectContaining({ score_differential: 9.4 }),
      ]);
    });
  });
});
