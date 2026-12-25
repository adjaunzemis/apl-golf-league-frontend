import { FlightInfo } from 'src/app/shared/flight.model';
import { MatchSummary } from 'src/app/shared/match.model';
import { BracketRound, playoffBracket } from './playoff-bracket';

let nextId = 1;
const match = (week: number, home: number, away: number, homeScore: number | null = null) =>
  ({
    match_id: nextId++,
    week,
    home_team_id: home,
    home_team_name: `T${home}`,
    away_team_id: away,
    away_team_name: `T${away}`,
    flight_name: 'Playoffs',
    home_score: homeScore,
    away_score: homeScore === null ? null : 11 - homeScore,
  }) as MatchSummary;

const info = (teams: number) =>
  ({ num_teams: teams, weeks: 3, start_date: new Date(2026, 7, 24) }) as FlightInfo;

/** Each slot as "home score / away score", e.g. "T1 8 / T8 3"; undecided teams are "?". */
const draw = (rounds: BracketRound[]) =>
  rounds.map((round) =>
    round.slots.map((slot) =>
      slot.entries
        .map((e) =>
          slot.bye && !e.name ? 'bye' : `${e.name ?? '?'}${e.score === null ? '' : ' ' + e.score}`,
        )
        .join(' / '),
    ),
  );

describe('playoffBracket', () => {
  beforeEach(() => (nextId = 1));

  it('draws 8 teams with each semifinal beside the quarterfinals it follows', () => {
    const rounds = playoffBracket(info(8), [
      match(1, 1, 8, 8),
      match(1, 2, 7, 5),
      match(1, 3, 6, 7),
      match(1, 4, 5, 4.5),
      match(2, 1, 5, 6),
      match(2, 3, 7),
    ]);
    expect(rounds.map((r) => [r.name, r.shortName, r.week])).toEqual([
      ['Quarterfinals', 'Quarters', 1],
      ['Semifinals', 'Semis', 2],
      ['Final', 'Final', 3],
    ]);
    expect(draw(rounds)).toEqual([
      ['T1 8 / T8 3', 'T4 4.5 / T5 6.5', 'T3 7 / T6 4', 'T2 5 / T7 6'],
      ['T1 6 / T5 5', 'T3 / T7'],
      ['T1 / ?'],
    ]);
    expect(rounds[0].slots[0].entries.map((e) => e.winner)).toEqual([true, false]);
    expect(rounds[2].date).toEqual(new Date(2026, 8, 7));
  });

  it('shows the winners so far before a round is drawn', () => {
    const rounds = playoffBracket(info(4), [match(1, 1, 4, 6.5), match(1, 2, 3, 4)]);
    expect(draw(rounds)).toEqual([['T1 6.5 / T4 4.5', 'T2 4 / T3 7'], ['T1 / T3']]);
    expect(rounds[1].slots[0].match).toBeUndefined();
  });

  it('draws 4 teams with the final drawn but not played', () => {
    const rounds = playoffBracket(info(4), [
      match(1, 1, 4, 6.5),
      match(1, 2, 3, 4),
      match(2, 3, 1),
    ]);
    // The final's home team is the second semifinal's winner, so that semifinal goes on top
    expect(draw(rounds)).toEqual([['T2 4 / T3 7', 'T1 6.5 / T4 4.5'], ['T3 / T1']]);
  });

  it('gives a team with no first-round match a bye', () => {
    const rounds = playoffBracket(info(6), [
      match(1, 3, 6, 7),
      match(1, 4, 5, 4),
      match(2, 1, 5),
      match(2, 2, 3),
    ]);
    expect(draw(rounds)).toEqual([
      ['T1 / bye', 'T4 4 / T5 7', 'T2 / bye', 'T3 7 / T6 4'],
      ['T1 / T5', 'T2 / T3'],
      ['? / ?'],
    ]);
  });

  it('has a round for each week even before any match is drawn', () => {
    expect(playoffBracket(info(8), []).map((r) => r.slots.length)).toEqual([4, 2, 1]);
  });
});
