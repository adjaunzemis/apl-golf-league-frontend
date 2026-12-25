/**
 * A stand-in for the backend's `POST matches/preview` over the fixture league, so the scorecard
 * screenshots show handicaps, strokes and team results. The backend's rules are the real ones
 * (adjaunzemis/apl-golf-league-backend docs/scoring-and-handicapping.md); this copy only has to
 * draw the fixture scorecards, and the backend's golden fixtures check the rules themselves.
 */
import type {
  HoleResultPreview,
  MatchHoleResult,
  MatchPreview,
  MatchPreviewInput,
  MatchWinner,
} from '../../src/app/shared/match.model';
import type {
  ScorecardPreview,
  ScorecardPreviewGolfer,
  ScorecardPreviewInput,
} from '../../src/app/shared/handicap.model';
import type { Tee } from '../../src/app/shared/tee.model';
import * as league from './league';

const tees: Tee[] = [league.whiteTee, league.redTee];

export const playingHandicap = (index: number | undefined, tee: Tee): number | null => {
  if (index === undefined) return null;
  const par = tee.holes.reduce((sum, hole) => sum + hole.par, 0);
  return Math.floor(index * (tee.slope / 113) + (tee.rating - par) + 0.5);
};

/** The playing handicap doubled over 18 stroke indexes */
export const strokes = (strokeIndex: number, handicap: number): number =>
  handicap < 0
    ? -handicap * 2 > 18 - strokeIndex
      ? -1
      : 0
    : Math.floor((handicap * 2) / 18) + ((handicap * 2) % 18 >= strokeIndex ? 1 : 0);

const winner = (home: number, away: number): MatchWinner =>
  home < away ? 'Home' : home > away ? 'Away' : 'Tie';

export function matchPreview(input: MatchPreviewInput): MatchPreview {
  const rounds = input.rounds.map((round) => {
    const tee = tees.find((t) => t.id === round.tee_id)!;
    const golfer = league.golfers.find((g) => g.id === round.golfer_ids[0]);
    const handicap = playingHandicap(golfer?.handicap_index, tee);
    const holes = round.holes.map((input): HoleResultPreview => {
      const hole = tee.holes.find((h) => h.id === input.hole_id)!;
      const handicapStrokes = handicap === null ? 0 : strokes(hole.stroke_index, handicap);
      const max = 2 * hole.par + handicapStrokes;
      return {
        number: hole.number,
        par: hole.par,
        stroke_index: hole.stroke_index,
        gross_score: input.gross_score,
        handicap_strokes: handicapStrokes,
        adjusted_gross_score: Math.min(input.gross_score, max),
        net_score: input.gross_score - handicapStrokes,
        max_gross_score: max,
        is_valid: input.gross_score >= 1 && input.gross_score <= max,
      };
    });
    return {
      team_id: round.team_id,
      golfer_ids: round.golfer_ids,
      tee_id: round.tee_id,
      playing_handicap: handicap,
      holes,
      is_valid: handicap !== null && holes.every((h) => h.is_valid),
    };
  });

  const home = rounds.filter((r) => r.team_id === input.home_team_id);
  const away = rounds.filter((r) => r.team_id === input.away_team_id);
  const total = (team: typeof rounds) =>
    team.reduce((sum, round) => sum + (round.playing_handicap ?? 0), 0);
  const difference = total(home) - total(away);
  const holeResults = home[0].holes.map((hole, i): MatchHoleResult => {
    const homeStrokes = strokes(hole.stroke_index, Math.max(difference, 0));
    const awayStrokes = strokes(hole.stroke_index, Math.max(-difference, 0));
    const homeGross = home.reduce((sum, r) => sum + r.holes[i].gross_score, 0);
    const awayGross = away.reduce((sum, r) => sum + r.holes[i].gross_score, 0);
    return {
      home_team_gross_score: homeGross,
      home_team_net_score: homeGross - homeStrokes,
      home_team_handicap_strokes: homeStrokes,
      away_team_gross_score: awayGross,
      away_team_net_score: awayGross - awayStrokes,
      away_team_handicap_strokes: awayStrokes,
      winner: winner(homeGross - homeStrokes, awayGross - awayStrokes),
    };
  });

  // The holes every golfer has a valid score on, and the points and net totals over them
  const complete = holeResults
    .map((_, i) => i)
    .filter((i) => rounds.every((r) => r.holes[i].is_valid));
  const points = (side: MatchWinner) =>
    complete.reduce(
      (sum, i) =>
        sum + (holeResults[i].winner === side ? 1 : holeResults[i].winner === 'Tie' ? 0.5 : 0),
      0,
    );
  const net = (key: 'home_team_net_score' | 'away_team_net_score') =>
    complete.reduce((sum, i) => sum + holeResults[i][key], 0);
  const progress = rounds.every((r) => r.playing_handicap !== null)
    ? {
        holes_complete: complete.map((i) => home[0].holes[i].number),
        home_hole_points: points('Home'),
        away_hole_points: points('Away'),
        home_net_total: net('home_team_net_score'),
        away_net_total: net('away_team_net_score'),
      }
    : null;

  const isValid = rounds.every((r) => r.is_valid);
  let homeScore: number | null = null;
  let awayScore: number | null = null;
  if (isValid) {
    homeScore = 0;
    awayScore = 0;
    for (const result of holeResults) {
      homeScore += result.winner === 'Home' ? 1 : result.winner === 'Tie' ? 0.5 : 0;
      awayScore += result.winner === 'Away' ? 1 : result.winner === 'Tie' ? 0.5 : 0;
    }
    const net = winner(
      holeResults.reduce((sum, r) => sum + r.home_team_net_score, 0),
      holeResults.reduce((sum, r) => sum + r.away_team_net_score, 0),
    );
    homeScore += net === 'Home' ? 2 : net === 'Tie' ? 1 : 0;
    awayScore += net === 'Away' ? 2 : net === 'Tie' ? 1 : 0;
  }
  const matchWinner =
    homeScore === null || awayScore === null ? null : winner(-homeScore, -awayScore);
  return {
    match_id: null,
    rounds,
    hole_results: holeResults,
    is_valid: isValid,
    progress,
    home_score: homeScore,
    away_score: awayScore,
    winner: matchWinner,
    winner_team_id:
      matchWinner === 'Home'
        ? input.home_team_id
        : matchWinner === 'Away'
          ? input.away_team_id
          : null,
  };
}

/** A stand-in for `POST handicaps/scorecard-preview` (backend #489), by the same rules. */
export function scorecardPreview(input: ScorecardPreviewInput): ScorecardPreview {
  const golfers = input.golfers.map((entry): ScorecardPreviewGolfer => {
    const tee = tees.find((t) => t.id === entry.tee_id)!;
    const golfer = league.golfers.find((g) => g.id === entry.golfer_id)!;
    const calculated = playingHandicap(golfer.handicap_index, tee);
    const used = entry.playing_handicap ?? calculated;
    return {
      golfer_id: golfer.id,
      golfer_name: golfer.name,
      handicap_index: golfer.handicap_index ?? null,
      playing_handicap: used,
      calculated_playing_handicap: calculated,
      tee_id: tee.id,
      tee_name: tee.name,
      side: entry.side ?? null,
      holes: tee.holes.map((hole) => {
        const handicapStrokes = used === null ? 0 : strokes(hole.stroke_index, used);
        return {
          hole_id: hole.id,
          number: hole.number,
          par: hole.par,
          stroke_index: hole.stroke_index,
          handicap_strokes: handicapStrokes,
          max_strokes: 2 * hole.par + handicapStrokes,
        };
      }),
    };
  });
  const side = (s: string) => golfers.filter((g) => g.side === s);
  const total = (team: ScorecardPreviewGolfer[]) =>
    team.reduce((sum, g) => sum + (g.playing_handicap ?? 0), 0);
  const a = side('A');
  const difference = total(a) - total(side('B'));
  return {
    date_played: String(input.date_played),
    track_id: tees.find((t) => t.id === input.golfers[0].tee_id)!.track_id,
    golfers,
    side_holes: a.length
      ? a[0].holes.map((hole) => ({
          number: hole.number,
          side_a_strokes: strokes(hole.stroke_index, Math.max(difference, 0)),
          side_b_strokes: strokes(hole.stroke_index, Math.max(-difference, 0)),
        }))
      : [],
  };
}
