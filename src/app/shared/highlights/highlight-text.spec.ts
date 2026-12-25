import { Highlight } from '../highlight.model';
import { highlightTag, highlightText } from './highlight-text';

const highlight = (values: Partial<Highlight>): Highlight =>
  ({
    id: 1,
    year: 2026,
    source: 'Auto',
    occurred_on: '2026-06-08',
    message: null,
    hidden: false,
    created_at: '',
    details: {},
    golfer_name: 'Emery Brooks',
    team_name: 'Fairway Finders',
    flight_name: 'Monday Flight',
    week: 6,
    ...values,
  }) as Highlight;

describe('highlightText', () => {
  it('words each kind for the flight page', () => {
    const cases: [Partial<Highlight>, string][] = [
      [
        { kind: 'Hole in One', details: { hole: 7, par: 3, gross_score: 1 } },
        'Emery Brooks made a hole in one on hole 7 in week 6',
      ],
      [
        { kind: 'Albatross', details: { hole: 12, par: 5, gross_score: 2 } },
        'Emery Brooks made an albatross on hole 12, 2 on a par 5 in week 6',
      ],
      [
        { kind: 'Eagle', details: { hole: 3, par: 5, gross_score: 3 } },
        'Emery Brooks made an eagle on hole 3, 3 on a par 5 in week 6',
      ],
      [
        { kind: 'Low Gross Round', details: { gross_score: 39, par: 36, tied: 1 } },
        'Emery Brooks shot 39 (+3), the low round in week 6',
      ],
      [
        { kind: 'Low Net Round', details: { net_score: 33, par: 36, tied: 2 } },
        'Emery Brooks shot a net 33 (-3), tied for the low net in week 6',
      ],
      [
        { kind: 'Low Gross Round', details: { gross_score: 36, par: 36, tied: 1 } },
        'Emery Brooks shot 36 (even), the low round in week 6',
      ],
      [
        {
          kind: 'Win Streak',
          golfer_name: null,
          team_name: 'Pin Seekers',
          details: { wins: 3, first_week: 4, last_week: 6 },
        },
        'Pin Seekers won three straight, weeks 4 to 6',
      ],
      [{ kind: 'Kudos', source: 'Manual', message: 'Thanks, all' }, 'Thanks, all'],
    ];
    for (const [values, text] of cases) {
      expect(highlightText(highlight(values), 'flight')).toBe(text);
    }
  });

  it('names the flight or tournament on other pages', () => {
    const eagle = highlight({ kind: 'Eagle', details: { hole: 3, par: 5, gross_score: 3 } });
    expect(highlightText(eagle, 'golfer')).toBe(
      'Emery Brooks made an eagle on hole 3, 3 on a par 5 in week 6 of Monday Flight',
    );
    const ace = highlight({
      kind: 'Hole in One',
      week: null,
      flight_name: null,
      tournament_name: 'Club Championship',
      details: { hole: 7, par: 3, gross_score: 1 },
    });
    expect(highlightText(ace, 'league')).toBe(
      'Emery Brooks made a hole in one on hole 7 at Club Championship',
    );
    expect(highlightText(ace, 'tournament')).toBe('Emery Brooks made a hole in one on hole 7');
    const streak = highlight({
      kind: 'Win Streak',
      golfer_name: null,
      team_name: 'Pin Seekers',
      details: { wins: 4, first_week: 1, last_week: 4 },
    });
    expect(highlightText(streak, 'league')).toBe(
      'Pin Seekers won four straight, weeks 1 to 4 in Monday Flight',
    );
    // A team's page names its flight already
    expect(highlightText(streak, 'team')).toBe('Pin Seekers won four straight, weeks 1 to 4');
    expect(highlightText(eagle, 'team')).toBe(
      'Emery Brooks made an eagle on hole 3, 3 on a par 5 in week 6',
    );
  });

  it("names a group round's team", () => {
    const eagle = highlight({
      kind: 'Eagle',
      golfer_name: null,
      details: { hole: 3, par: 5, gross_score: 3 },
    });
    expect(highlightText(eagle, 'tournament')).toContain('Fairway Finders made an eagle');
  });

  it('has short tags', () => {
    expect(highlightTag(highlight({ kind: 'Hole in One' }))).toBe('Ace');
    expect(highlightTag(highlight({ kind: 'Low Gross Round' }))).toBe('Low round');
    expect(highlightTag(highlight({ kind: 'Win Streak' }))).toBe('Streak');
    expect(highlightTag(highlight({ kind: 'Eagle' }))).toBe('Eagle');
  });
});
