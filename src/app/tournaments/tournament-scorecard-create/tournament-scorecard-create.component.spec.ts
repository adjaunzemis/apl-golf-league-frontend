import { ChangeDetectorRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { provideRouter, Router } from '@angular/router';

import {
  PREVIEW_DELAY_MS,
  TournamentScorecardCreateComponent,
} from './tournament-scorecard-create.component';
import { TournamentsService } from '../tournaments.service';
import { SeasonsService } from '../../seasons/seasons.service';
import { CoursesService } from '../../courses/courses.service';
import {
  TournamentData,
  TournamentInfo,
  TournamentPreview,
  TournamentTeamRound,
  TournamentTeamScorecard,
} from '../../shared/tournament.model';
import { TournamentInput } from '../../shared/match.model';
import { RoundData } from '../../shared/round.model';
import { of } from 'rxjs';
import { Course } from '../../shared/course.model';
import {
  FakeRequestState,
  fakeRequestState,
  fakeSeasonsService,
  stubResizeObserver,
} from 'src/app/testing/component-testing';

describe('TournamentScorecardCreateComponent loading states', () => {
  let fixture: ComponentFixture<TournamentScorecardCreateComponent>;
  let component: TournamentScorecardCreateComponent;
  let el: HTMLElement;

  let tournaments: FakeRequestState<TournamentInfo[]>;
  let tournament: FakeRequestState<TournamentData>;
  let courseDetails: FakeRequestState<Course>;
  let teamScorecard: FakeRequestState<TournamentTeamScorecard>;
  let preview: FakeRequestState<TournamentPreview>;
  let teamTrackRounds: FakeRequestState<TournamentTeamRound[]>;
  let tournamentsService: Record<string, ReturnType<typeof vi.fn>>;
  let coursesService: Record<string, unknown>;

  const season = { year: 2027, is_active: true };
  const scramble = { id: 8, name: 'Spring Scramble' } as TournamentInfo;
  const scrambleData = {
    id: 8,
    name: 'Spring Scramble',
    course_id: 21,
    scramble: true,
    teams: [],
    divisions: [],
  } as unknown as TournamentData;
  const course = { id: 21, name: 'Diamond Ridge', tracks: [] } as unknown as Course;

  beforeEach(() => {
    stubResizeObserver();
    localStorage.clear(); // no score drafts from another test
    tournaments = fakeRequestState();
    tournament = fakeRequestState({ loading: false });
    courseDetails = fakeRequestState({ loading: false });
    teamScorecard = fakeRequestState({ loading: false });
    preview = fakeRequestState({ loading: false });
    teamTrackRounds = fakeRequestState({ loading: false });
    tournamentsService = {
      getList: vi.fn(() => tournaments.start()),
      getTournament: vi.fn(() => tournament.start()),
      getTeamScorecard: vi.fn(() => teamScorecard.start()),
      previewRounds: vi.fn(() => preview.start({ keepValue: true })),
      clearPreview: vi.fn(() => preview.respond(undefined as never)),
      getTeamTrackRounds: vi.fn(() => teamTrackRounds.start()),
      postRounds: vi.fn(),
    };
    coursesService = {
      course: courseDetails.state,
      getCourse: vi.fn(() => courseDetails.start()),
    };

    TestBed.configureTestingModule({
      imports: [TournamentScorecardCreateComponent],
      providers: [
        {
          provide: TournamentsService,
          useValue: {
            ...tournamentsService,
            list: tournaments.state,
            tournament: tournament.state,
            teamScorecard: teamScorecard.state,
            preview: preview.state,
            teamTrackRounds: teamTrackRounds.state,
          },
        },
        { provide: CoursesService, useValue: coursesService },
        {
          provide: SeasonsService,
          useValue: fakeSeasonsService([season]),
        },
        { provide: MessageService, useValue: { add: vi.fn() } },
        provideRouter([]),
      ],
    });
    fixture = TestBed.createComponent(TournamentScorecardCreateComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  const chooseTournament = () => {
    component.onTournamentChange({ value: scramble } as never);
    fixture.detectChanges();
  };

  it('shows the form, not a page spinner, while the tournament list loads', () => {
    expect(tournamentsService['getList']).toHaveBeenCalledWith(2027);
    expect(component.loadingTournaments()).toBe(true);
    expect(el.textContent).toContain('Post tournament scores');
    expect(el.querySelector('p-progress-spinner')).toBeNull();

    tournaments.respond([scramble]);
    expect(component.loadingTournaments()).toBe(false);
  });

  it('keeps the page, with skeleton team rows, while a chosen tournament loads', () => {
    tournaments.respond([scramble]);
    chooseTournament();

    expect(tournamentsService['getTournament']).toHaveBeenCalledWith(8);
    expect(el.textContent).toContain('Post tournament scores');
    expect(el.querySelector('[aria-label="Loading teams"]')).not.toBeNull();

    tournament.respond(scrambleData);
    fixture.detectChanges();

    expect(component.loadingTournament()).toBe(false);
    expect(el.querySelector('[aria-label="Loading teams"]')).toBeNull();
    expect(el.textContent).toContain('Team');
  });

  it('waits for the course before the scorecard can be posted', () => {
    tournaments.respond([scramble]);
    chooseTournament();
    tournament.respond(scrambleData);
    fixture.detectChanges(); // the tournament is applied from an effect

    // The tournament's data arriving must not end the course's loading state
    expect(coursesService['getCourse']).toHaveBeenCalledWith(21);
    expect(component.loadingCourse()).toBe(true);
    expect(component.loadingAny()).toBe(true);

    courseDetails.respond(course);
    expect(component.loadingCourse()).toBe(false);
    expect(component.loadingAny()).toBe(false);
  });

  it("forgets the previous tournament's course when another tournament is chosen", () => {
    tournaments.respond([scramble]);
    chooseTournament();
    tournament.respond(scrambleData);
    fixture.detectChanges(); // the tournament is applied from an effect
    courseDetails.respond(course);
    fixture.detectChanges();
    expect(component.course).toBe(course);

    chooseTournament();
    expect(component.course).toBeNull();
  });

  it("shows an error with Retry when the tournament's course can't load", () => {
    tournaments.respond([scramble]);
    chooseTournament();
    tournament.respond(scrambleData);
    fixture.detectChanges(); // the tournament is applied from an effect
    courseDetails.fail();
    fixture.detectChanges();

    const alert = el.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain("Couldn't load this tournament's course");
    (alert.querySelector('button') as HTMLButtonElement).click();
    expect(courseDetails.state.retry).toHaveBeenCalled();
  });

  describe('scoring from the API (#361)', () => {
    const bestBall = { id: 9, name: 'Best Ball Open' } as TournamentInfo;
    const tee = {
      id: 31,
      name: 'White',
      gender: "Men's",
      rating: 35.4,
      slope: 124,
      color: 'White',
      holes: [
        { id: 301, number: 1, par: 4, yardage: 350, stroke_index: 1 },
        { id: 302, number: 2, par: 3, yardage: 150, stroke_index: 2 },
      ],
    };
    const bestBallCourse = {
      id: 22,
      name: 'Pine Hollow',
      tracks: [{ id: 41, name: 'Front', tees: [tee] }],
    } as unknown as Course;
    const team = {
      id: 51,
      name: 'Long Hitters',
      tournament_id: 9,
      golfers: [
        { golfer_id: 61, golfer_name: 'Alex', division_name: 'Middle', role: 'Captain' },
        { golfer_id: 62, golfer_name: 'Emery', division_name: 'Middle', role: 'Player' },
      ],
      rounds: [],
    };
    const bestBallData = {
      id: 9,
      name: 'Best Ball Open',
      course_id: 22,
      bestball: 1,
      scramble: false,
      date: new Date('2026-06-06T12:00:00Z'),
      teams: [team],
      divisions: [],
    } as unknown as TournamentData;
    const scorecardRound = (golferId: number, name: string, handicap: number) => ({
      golfer_ids: [golferId],
      golfer_names: [name],
      division_id: 3,
      course_id: 22,
      track_id: 41,
      tee_id: 31,
      playing_handicap: handicap,
      holes: [
        { hole_id: 301, number: 1, par: 4, stroke_index: 1, handicap_strokes: 1, max_strokes: 9 },
        { hole_id: 302, number: 2, par: 3, stroke_index: 2, handicap_strokes: 0, max_strokes: 6 },
      ],
    });
    const card: TournamentTeamScorecard = {
      tournament_id: 9,
      team_id: 51,
      team_name: 'Long Hitters',
      date_played: new Date('2026-06-06T12:00:00Z'),
      rounds: [scorecardRound(61, 'Alex', 4), scorecardRound(62, 'Emery', 0)],
    };
    const previewHole = (number: number, gross: number, strokes: number, valid = true) => ({
      number,
      par: number === 1 ? 4 : 3,
      stroke_index: number,
      gross_score: gross,
      handicap_strokes: strokes,
      adjusted_gross_score: gross,
      net_score: gross - strokes,
      max_gross_score: 9,
      is_valid: valid,
    });
    /** The server's answer for scores (golfer 61's, then 62's) on holes 1 and 2. */
    const previewFor = (scores: number[][], valid = true): TournamentPreview => ({
      tournament_id: 9,
      rounds: scores.map((gross, i) => ({
        team_id: 51,
        golfer_ids: [61 + i],
        track_id: 41,
        tee_id: 31,
        playing_handicap: i === 0 ? 4 : 0,
        holes: [previewHole(1, gross[0], i === 0 ? 1 : 0, valid), previewHole(2, gross[1], 0)],
        is_valid: valid,
      })),
      team_rounds: [
        {
          team_id: 51,
          track_id: 41,
          par: 7,
          holes: [
            { number: 1, par: 4, gross_score: 4, net_score: 3 },
            { number: 2, par: 3, gross_score: null, net_score: null },
          ],
          gross_score: null,
          net_score: null,
        },
      ],
      is_valid: valid,
    });

    const pickTeam = (t: unknown = team) => {
      tournaments.respond([bestBall]);
      component.onTournamentChange({ value: bestBall } as never);
      tournament.respond(bestBallData);
      fixture.detectChanges();
      courseDetails.respond(bestBallCourse);
      fixture.detectChanges();
      component.onTeamChange({ value: component.teams[0] ?? t } as never);
      // As the select's change event would
      fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck();
      fixture.detectChanges();
    };
    const previewInput = (): TournamentInput =>
      tournamentsService['previewRounds'].mock.lastCall![1] as TournamentInput;
    const enter = (round: RoundData, scores: number[]) => {
      round.holes.forEach((h, i) => (h.gross_score = scores[i]));
      component.onRoundChange();
    };

    afterEach(() => vi.useRealTimers());

    it("builds the rows from the team's scorecard: server handicaps and strokes", () => {
      pickTeam();
      expect(tournamentsService['getTeamScorecard']).toHaveBeenCalledWith(9, 51);
      teamScorecard.respond(card);
      fixture.detectChanges();

      expect(component.rounds.map((r) => [r.golfer_name, r.golfer_playing_handicap])).toEqual([
        ['Alex', 4],
        ['Emery', 0],
      ]);
      expect(
        component.rounds[0].holes.map((h) => [h.handicap_strokes, h.yardage, h.max_gross_score]),
      ).toEqual([
        [1, 350, 9],
        [0, 150, 6],
      ]);
      expect(component.rounds[0].tee_par).toBe(7);
      // A first preview, so the team line shows the track's par
      expect(previewInput().rounds.map((r) => r.golfer_ids)).toEqual([[61], [62]]);
    });

    it('previews the entered scores after a pause and shows the team score', () => {
      vi.useFakeTimers();
      pickTeam();
      teamScorecard.respond(card);
      fixture.detectChanges();
      tournamentsService['previewRounds'].mockClear();

      enter(component.rounds[0], [5, 0]);
      enter(component.rounds[1], [4, 0]);
      expect(tournamentsService['previewRounds']).not.toHaveBeenCalled();
      vi.advanceTimersByTime(300);
      expect(tournamentsService['previewRounds']).toHaveBeenCalledTimes(1);

      const input = previewInput();
      expect(input.rounds[0]).toEqual({
        team_id: 51,
        golfer_ids: [61],
        course_id: 22,
        track_id: 41,
        tee_id: 31,
        holes: [
          { hole_id: 301, gross_score: 5 },
          { hole_id: 302, gross_score: 0 },
        ],
      });

      preview.respond(
        previewFor([
          [5, 0],
          [4, 0],
        ]),
      );
      fixture.detectChanges();
      const teamLine = component.getTrackTeamRound(41)!;
      expect(teamLine.tee_par).toBe(7);
      expect(teamLine.holes.map((h) => h.gross_score)).toEqual([4, 0]);
      expect(component.isValid()).toBe(false); // hole 2 not entered
    });

    it('ignores a preview of older scores', () => {
      pickTeam();
      teamScorecard.respond(card);
      fixture.detectChanges();
      enter(component.rounds[0], [6, 3]);
      enter(component.rounds[1], [4, 3]);

      preview.respond(
        previewFor([
          [5, 3],
          [4, 3],
        ]),
      );
      fixture.detectChanges();
      expect(component.isValid()).toBe(false);
      expect(component.getTrackTeamRound(41)).toBeUndefined();

      preview.respond(
        previewFor([
          [6, 3],
          [4, 3],
        ]),
      );
      fixture.detectChanges();
      expect(component.isValid()).toBe(true);
    });

    it("can't post scores the server finds out of range", () => {
      pickTeam();
      teamScorecard.respond(card);
      fixture.detectChanges();
      enter(component.rounds[0], [12, 3]);
      enter(component.rounds[1], [4, 3]);
      preview.respond(
        previewFor(
          [
            [12, 3],
            [4, 3],
          ],
          false,
        ),
      );
      expect(component.isValid()).toBe(false);
    });

    it('sends a playing handicap changed by hand as an override, and posts gross scores', () => {
      pickTeam();
      teamScorecard.respond(card);
      fixture.detectChanges();
      component.rounds[0].golfer_playing_handicap = 6;
      enter(component.rounds[0], [5, 3]);
      enter(component.rounds[1], [4, 3]);
      tournamentsService['postRounds'].mockReturnValue(of([]));

      component.onRoundChange();
      vi.useFakeTimers();
      component.onRoundChange();
      vi.advanceTimersByTime(300);
      expect(previewInput().rounds[0].playing_handicap_override).toBe(6);
      expect(previewInput().rounds[1].playing_handicap_override).toBeUndefined();

      // Posting doesn't wait for a valid preview in this test: it's what's sent that matters
      vi.spyOn(component, 'isValid').mockReturnValue(true);
      component.onSubmit();
      const posted = tournamentsService['postRounds'].mock.lastCall![0] as TournamentInput;
      expect(posted.rounds.map((r) => r.playing_handicap_override)).toEqual([6, undefined]);
      expect(posted.rounds.some((r) => 'golfer_playing_handicap' in r)).toBe(false);
    });

    it("shows a posted team's scores from the API", () => {
      const posted = {
        round_id: 71,
        golfer_id: 61,
        golfer_name: 'Alex',
        team_id: 51,
        track_id: 41,
        track_name: 'Front',
        tee_id: 31,
        tee_name: 'White',
        tee_gender: "Men's",
        tee_rating: 35.4,
        tee_slope: 124,
        tee_par: 7,
        golfer_playing_handicap: 4,
        holes: [
          { number: 1, par: 4, stroke_index: 1, yardage: 350, gross_score: 5, handicap_strokes: 1 },
          { number: 2, par: 3, stroke_index: 2, yardage: 150, gross_score: 3, handicap_strokes: 0 },
        ],
      } as unknown as RoundData;
      bestBallData.teams[0].rounds = [posted];
      try {
        pickTeam();
      } finally {
        bestBallData.teams[0].rounds = [];
      }

      expect(component.isReadOnly).toBe(true);
      expect(tournamentsService['getTeamTrackRounds']).toHaveBeenCalledWith(9, 51);
      expect(tournamentsService['getTeamScorecard']).not.toHaveBeenCalled();
      teamTrackRounds.respond([
        {
          team_id: 51,
          track_id: 41,
          par: 7,
          holes: [
            { number: 1, par: 4, gross_score: 5, net_score: 4 },
            { number: 2, par: 3, gross_score: 3, net_score: 3 },
          ],
          gross_score: 8,
          net_score: 7,
        },
      ]);
      fixture.detectChanges();
      const teamLine = component.getTrackTeamRound(41)!;
      expect(teamLine.holes.map((h) => [h.gross_score, h.handicap_strokes])).toEqual([
        [5, 0],
        [3, 0],
      ]);
    });

    it("shows an error with Retry when the team's scorecard can't load", () => {
      pickTeam();
      teamScorecard.fail();
      fixture.detectChanges();
      const alert = el.querySelector('[role="alert"]')!;
      expect(alert.textContent).toContain("Couldn't load this team's scorecard");
    });

    it('lists the teams with whether each is posted, and opens one from the list (#411)', () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      tournaments.respond([bestBall]);
      component.onTournamentChange({ value: bestBall } as never);
      tournament.respond(bestBallData);
      fixture.detectChanges();
      courseDetails.respond(bestBallCourse);
      fixture.detectChanges();
      expect(el.textContent).toContain('Teams (0 of 1 posted)');

      const row = [...el.querySelectorAll('button')].find((b) =>
        b.textContent?.includes('Long Hitters'),
      )!;
      expect(row.textContent).toContain('Not posted');
      row.click();
      fixture.detectChanges();
      expect(tournamentsService['getTeamScorecard']).toHaveBeenCalledWith(9, 51);
      expect(navigate).toHaveBeenCalledWith(
        [],
        expect.objectContaining({ queryParams: { tab: 'scores' } }),
      );
      expect(row.textContent).toContain('Entering');
    });

    it("shows the team's running score from the preview, once the API gives it (#411)", () => {
      vi.useFakeTimers();
      pickTeam();
      teamScorecard.respond(card);
      fixture.detectChanges();
      enter(component.rounds[0], [4, 0]);
      enter(component.rounds[1], [5, 0]);
      vi.advanceTimersByTime(PREVIEW_DELAY_MS);

      // Before backend#488 the preview has no score so far
      preview.respond(
        previewFor([
          [4, 0],
          [5, 0],
        ]),
      );
      fixture.detectChanges();
      expect(component.soFar).toBeNull();

      const withSoFar = previewFor([
        [4, 0],
        [5, 0],
      ]);
      withSoFar.team_rounds[0] = {
        ...withSoFar.team_rounds[0],
        holes_complete: [1],
        par_so_far: 4,
        gross_score_so_far: 4,
        net_score_so_far: 3,
      };
      preview.respond(withSoFar);
      fixture.detectChanges();
      expect(component.soFar).toEqual({ holes: [1], par: 4, gross: 4, net: 3 });
      expect(component.thru).toBe('Thru 1');
      expect(component.toPar).toBe('E');
      expect(component.soFarLabel).toBe('Team best ball');
      expect(component.teamHole(41, 1)).toBe(4);
      expect(component.scoresLeft).toBe(2);
    });

    it('steps hole by hole on a phone, and stops at the last hole (#411)', () => {
      pickTeam();
      teamScorecard.respond(card);
      fixture.detectChanges();
      expect(component.rows.map((r) => r.name)).toEqual(['Alex', 'Emery']);
      expect(component.isFirstHole).toBe(true);
      component.nextHole();
      expect(component.hole?.number).toBe(2);
      expect(component.isLastHole).toBe(true);
      component.nextHole();
      expect(component.hole?.number).toBe(2);
      component.previousHole();
      expect(component.hole?.number).toBe(1);
    });

    it("notes a handicap changed by hand, and a cleared one goes back to the server's (#411)", () => {
      pickTeam();
      teamScorecard.respond(card);
      fixture.detectChanges();
      const round = component.rounds[0];
      component.setHandicap(round, 7);
      expect(round.golfer_playing_handicap).toBe(7);
      expect(component.handicapNote(round)).toBe('White tees, changed from 4');
      component.setHandicap(round, '');
      expect(round.golfer_playing_handicap).toBe(4);
      expect(component.handicapNote(round)).toBe('White tees');
    });

    it('keeps entered scores and changed handicaps on this device until they are posted', () => {
      localStorage.clear();
      pickTeam();
      teamScorecard.respond(card);
      fixture.detectChanges();
      enter(component.rounds[0], [4, 0]);
      component.setHandicap(component.rounds[1], 2);

      // The team is picked again, as after closing the tab: the card is rebuilt from the draft
      component.onTeamChange({ value: component.teams[0] } as never);
      teamScorecard.respond(card);
      fixture.detectChanges();
      expect(component.rounds[0].holes.map((h) => h.gross_score)).toEqual([4, 0]);
      expect(component.rounds[1].golfer_playing_handicap).toBe(2);
      expect(component.restoredDraft?.count).toBe(1);
      expect(component.hole?.number).toBe(1); // Emery has no score on hole 1 yet

      tournamentsService['postRounds'].mockReturnValue(of({}));
      component.setHandicap(component.rounds[1], ''); // back to the server's, as in the preview
      enter(component.rounds[0], [4, 3]);
      enter(component.rounds[1], [5, 4]);
      preview.respond(
        previewFor([
          [4, 3],
          [5, 4],
        ]),
      );
      component.onSubmit();
      expect(localStorage.getItem('apl-score-draft:tournament:9:team:51')).toBeNull();
    });
  });
});
