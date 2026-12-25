import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, map } from 'rxjs';

import { TournamentHomeComponent } from './tournament-home.component';
import { TournamentsService } from '../tournaments.service';
import { AuthService } from 'src/app/auth/auth.service';
import {
  TournamentInfo,
  TournamentStandings,
  TournamentTeam,
} from 'src/app/shared/tournament.model';
import { User } from 'src/app/shared/user.model';
import { Highlight } from 'src/app/shared/highlight.model';
import { HighlightsService } from 'src/app/highlights/highlights.service';
import { NotificationService } from 'src/app/notifications/notification.service';
import {
  FakeRequestState,
  fakeHighlightsService,
  fakeRequestState,
  mockNotificationService,
  stubResizeObserver,
} from 'src/app/testing/component-testing';

/**
 * The tournament page (#398) loads each panel on its own, opens the leader's scorecard (or the
 * team in `?team=`), and before any scores are posted shows who has signed up instead.
 */
describe('TournamentHomeComponent', () => {
  let fixture: ComponentFixture<TournamentHomeComponent>;
  let el: HTMLElement;
  let params$: BehaviorSubject<Record<string, string>>;
  let states: Record<string, FakeRequestState<unknown>>;
  let service: Record<string, ReturnType<typeof vi.fn>>;
  let highlightsService: ReturnType<typeof fakeHighlightsService>;
  const user = signal<User | null>(null);

  // The tests' "now" is real time, so dates are relative to it
  const days = (n: number) => new Date(Date.now() + n * 86_400_000);
  const info = (date: Date, extra: Partial<TournamentInfo> = {}) =>
    ({
      id: 8,
      name: 'Spring Classic',
      year: 2027,
      date,
      course: 'Pine Hollow',
      num_teams: 2,
      bestball: 1,
      signup_start_date: days(-60),
      signup_stop_date: days(-30),
      secretary: 'Jordan Ellis',
      secretary_email: 'Jordan@example.com',
      ...extra,
    }) as TournamentInfo;
  const standings = (scores: [number, string, number, number][]): TournamentStandings => ({
    tournament_id: 8,
    teams: scores.map(([team_id, team_name, gross_score, net_score]) => ({
      team_id,
      team_name,
      gross_score,
      net_score,
      position: '',
    })),
    golfers: [],
  });
  const teams = [
    { team_id: 1, name: 'Fore Play', golfers: [{ golfer_id: 11, name: 'Alex', role: 'Captain' }] },
    { team_id: 2, name: 'Tee Party', golfers: [{ golfer_id: 12, name: 'Blair', role: 'Captain' }] },
  ] as unknown as TournamentTeam[];

  beforeAll(() => stubResizeObserver());

  beforeEach(() => {
    params$ = new BehaviorSubject<Record<string, string>>({ id: '8' });
    states = {};
    service = {};
    user.set(null);
    const provided: Record<string, unknown> = {};
    for (const [name, method] of [
      ['info', 'getInfo'],
      ['divisions', 'getDivisions'],
      ['teams', 'getTeams'],
      ['freeAgents', 'getFreeAgents'],
      ['standings', 'getStandings'],
      ['statistics', 'getStatistics'],
      ['teamRounds', 'getRoundsForTeam'],
      ['teamTrackRounds', 'getTeamTrackRounds'],
    ]) {
      const state = fakeRequestState<unknown>();
      states[name] = state;
      service[method] = vi.fn(() => state.start());
      provided[name] = state.state;
    }

    highlightsService = fakeHighlightsService();

    TestBed.configureTestingModule({
      imports: [TournamentHomeComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { queryParams: params$, queryParamMap: params$.pipe(map(convertToParamMap)) },
        },
        { provide: TournamentsService, useValue: { ...service, ...provided } },
        { provide: AuthService, useValue: { user } },
        { provide: HighlightsService, useValue: highlightsService },
        { provide: NotificationService, useValue: mockNotificationService() },
      ],
    });
    fixture = TestBed.createComponent(TournamentHomeComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  const busy = (label: string) => el.querySelector(`[aria-busy="true"][aria-label="${label}"]`);
  const render = () => fixture.detectChanges();
  const headings = () => Array.from(el.querySelectorAll('h2')).map((h) => h.textContent?.trim());

  it('shows every panel with a skeleton before anything loads', () => {
    expect(service['getInfo']).toHaveBeenCalledWith(8);
    expect(service['getFreeAgents']).toHaveBeenCalledWith(8);
    expect(headings()).toEqual([
      'Leaderboard',
      'Highlights',
      'Scorecard',
      'Golfer stats',
      'Tournament info',
    ]);
    for (const label of ['Loading tournament', 'Loading the leaderboard', 'Loading golfer stats']) {
      expect(busy(label), label).not.toBeNull();
    }
  });

  it("opens the gross leader's scorecard", () => {
    states['info'].respond(info(days(-7)));
    states['teams'].respond(teams);
    states['standings'].respond(
      standings([
        [1, 'Fore Play', 80, 70],
        [2, 'Tee Party', 76, 72],
      ]),
    );
    render();

    expect(service['getRoundsForTeam']).toHaveBeenCalledWith(2);
    expect(service['getTeamTrackRounds']).toHaveBeenCalledWith(8, 2);
    expect(headings()).toContain('Tee Party');
    expect(el.textContent).toContain('Final');
    expect(el.textContent).toContain('2 teams, 2 golfers');
  });

  it('opens the team in the URL, and another when it changes, without reloading the rest', () => {
    params$.next({ id: '8', team: '1' });
    states['standings'].respond(
      standings([
        [1, 'Fore Play', 80, 70],
        [2, 'Tee Party', 76, 72],
      ]),
    );
    render();
    expect(service['getRoundsForTeam']).toHaveBeenLastCalledWith(1);
    expect(headings()).toContain('Fore Play');

    params$.next({ id: '8', team: '2' });
    render();
    expect(service['getRoundsForTeam']).toHaveBeenLastCalledWith(2);
    expect(service['getInfo']).toHaveBeenCalledTimes(1);
  });

  it('shows who has signed up, and the details, before the tournament is played', () => {
    states['info'].respond(
      info(days(30), { signup_start_date: days(-10), signup_stop_date: days(10), num_teams: 2 }),
    );
    states['teams'].respond(teams);
    states['freeAgents'].respond([]);
    render();

    expect(headings()).toEqual(expect.arrayContaining(['Signed up', 'Details, fees and tees']));
    expect(headings()).not.toContain('Leaderboard');
    expect(el.textContent).toContain('Sign-ups open');
    expect(el.textContent).toContain('2 teams so far');
    expect(el.textContent).toContain('Teams (2)');
    expect(el.textContent).toContain('Free agents (0)');
    const signUp = el.querySelector<HTMLAnchorElement>('a[href^="/signups"]');
    expect(signUp?.textContent?.trim()).toBe('Sign up');
    expect(signUp?.getAttribute('href')).toBe('/signups?tournament=8');
    expect(service['getRoundsForTeam']).not.toHaveBeenCalled();
  });

  it('shows teams and details for a played date with no scores posted yet', () => {
    states['info'].respond(info(days(-1)));
    states['standings'].respond(standings([]));
    render();

    expect(headings()).toEqual(expect.arrayContaining(['Signed up', 'Details, fees and tees']));
    expect(headings()).not.toContain('Leaderboard');
  });

  it('emails every golfer on a team, but only when someone has an address (#400)', () => {
    states['info'].respond(info(days(-7)));
    states['teams'].respond([
      { team_id: 1, name: 'Fore Play', golfers: [{ golfer_id: 11, email: 'a@example.com' }] },
      { team_id: 2, name: 'Tee Party', golfers: [{ golfer_id: 12, email: 'b@example.com' }] },
    ]);
    render();
    const link = () =>
      Array.from(el.querySelectorAll<HTMLAnchorElement>('a[href^="mailto:"]')).find(
        (a) => a.textContent?.trim() === 'Email golfers',
      );
    expect(link()?.getAttribute('href')).toBe('mailto:a@example.com;b@example.com');

    states['teams'].respond([{ team_id: 1, name: 'Fore Play', golfers: [{ golfer_id: 11 }] }]);
    render();
    expect(link()).toBeUndefined();
  });

  it('emails the organizer, and lets only tournament editors edit', () => {
    states['info'].respond(info(days(-7)));
    render();
    const mailto = el.querySelector<HTMLAnchorElement>('a[href^="mailto:"]');
    expect(mailto?.textContent?.trim()).toBe('Email organizer');
    expect(mailto?.getAttribute('href')).toBe('mailto:jordan@example.com');
    expect(el.querySelector('[aria-label="Edit tournament"]')).toBeNull();

    user.set({ edit_tournaments: true } as User);
    render();
    expect(el.querySelector('[aria-label="Edit tournament"]')).not.toBeNull();
  });

  it("shows an error with Retry in just the panel that failed, and retries the scorecard's request", () => {
    params$.next({ id: '8', team: '1' });
    render();
    states['info'].respond(info(days(-7)));
    states['standings'].fail();
    states['teamRounds'].fail();
    render();

    const alerts = Array.from(el.querySelectorAll('[role="alert"]')).map((a) =>
      a.textContent?.trim(),
    );
    expect(alerts).toEqual([
      expect.stringContaining("Couldn't load the leaderboard"),
      expect.stringContaining("Couldn't load this team's scorecard"),
    ]);

    const buttons = Array.from(el.querySelectorAll<HTMLButtonElement>('[role="alert"] button'));
    buttons[1].click();
    expect(states['teamRounds'].state.retry).toHaveBeenCalled();
    expect(states['standings'].state.retry).not.toHaveBeenCalled();
  });

  it("shows the tournament's highlights under the leaderboard, and no panel without any", () => {
    states['info'].respond(info(days(-3)));
    render();
    expect(highlightsService.getHighlights).toHaveBeenLastCalledWith({ tournament_id: 8 });
    highlightsService.respond([]);
    render();
    expect(headings()).not.toContain('Highlights');

    highlightsService.respond([
      {
        id: 1,
        kind: 'Eagle',
        golfer_name: 'Alex',
        tournament_name: 'Spring Classic',
        week: null,
        details: { hole: 11, par: 5, gross_score: 3 },
        occurred_on: '2027-06-06',
        hidden: false,
      } as Highlight,
    ]);
    render();
    expect(headings()).toContain('Highlights');
    // The page names the tournament already
    expect(el.textContent).toContain('Alex made an eagle on hole 11, 3 on a par 5');
    expect(el.textContent).not.toContain('at Spring Classic');
  });

  it("lets tournament officers manage the tournament's highlights", () => {
    states['info'].respond(info(days(-3)));
    user.set({ edit_tournaments: true } as User);
    render();
    expect(highlightsService.getHighlights).toHaveBeenLastCalledWith({
      tournament_id: 8,
      include_hidden: true,
    });
    highlightsService.respond([]);
    render();
    // Officers see the panel even when it's empty, to add kudos
    expect(el.textContent).toContain('Manage');
    expect(fixture.componentInstance.highlightsScope()).toEqual({ year: 2027, tournament_id: 8 });
  });
});
