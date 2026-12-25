/**
 * Stand-ins for the backend's tournament scorecard, preview and team-round endpoints over the
 * fixture tournaments, so the tournament screenshots show handicaps, strokes and team scores.
 * The rules are the backend's (docs/scoring-and-handicapping.md); this copy only has to draw
 * the fixture scorecards.
 */
import type { TournamentInput } from '../../src/app/shared/match.model';
import type { RoundData } from '../../src/app/shared/round.model';
import type { Tee } from '../../src/app/shared/tee.model';
import type {
  TournamentData,
  TournamentPreview,
  TournamentTeamRound,
  TournamentTeamScorecard,
} from '../../src/app/shared/tournament.model';
import * as league from './league';
import { playingHandicap, strokes } from './match-preview';

const tees: Tee[] = [league.whiteTee, league.redTee];
const tournament = (id: number): TournamentData =>
  id === 2 ? league.scrambleTournamentData : league.tournamentData;

/** A scramble's team handicap: 25/20/15/10% of the golfers' handicaps, lowest first. */
const scrambleHandicap = (handicaps: number[]): number => {
  const h = [...handicaps].sort((a, b) => a - b);
  const [a, b, c, d] =
    h.length === 2 ? [h[0], h[0], h[1], h[1]] : h.length === 3 ? [h[0], h[1], h[1], h[2]] : h;
  return Math.floor(0.25 * a + 0.2 * b + 0.15 * c + 0.1 * d + 0.5);
};

/** The round's playing handicap on the tee: scratch without an index. */
const handicapOn = (golferIds: number[], tee: Tee): number => {
  const handicaps = golferIds.map(
    (id) => playingHandicap(league.golfers.find((g) => g.id === id)?.handicap_index, tee) ?? 0,
  );
  return handicaps.length === 1 ? handicaps[0] : scrambleHandicap(handicaps);
};

export function teamScorecard(tournamentId: number, teamId: number): TournamentTeamScorecard {
  const data = tournament(tournamentId);
  const team = data.teams.find((t) => t.id === teamId)!;
  const roundFor = (golferIds: number[], divisionId: number) => {
    const division = data.divisions.find((d) => d.id === divisionId)!;
    const teeIds = [...new Set([division.primary_tee_id, division.secondary_tee_id])];
    return teeIds.map((teeId) => {
      const tee = tees.find((t) => t.id === teeId)!;
      const handicap = handicapOn(golferIds, tee);
      return {
        golfer_ids: golferIds,
        golfer_names: golferIds.map(
          (id) => team.golfers.find((g) => g.golfer_id === id)!.golfer_name,
        ),
        division_id: divisionId,
        course_id: league.course.id,
        track_id: 1,
        tee_id: tee.id,
        playing_handicap: handicap,
        holes: tee.holes.map((hole) => {
          const handicapStrokes = strokes(hole.stroke_index, handicap);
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
  };
  const golfers = team.golfers;
  return {
    tournament_id: tournamentId,
    team_id: teamId,
    team_name: team.name,
    date_played: data.date!,
    rounds: data.scramble
      ? roundFor(
          golfers.map((g) => g.golfer_id),
          golfers[0].division_id!,
        )
      : golfers.flatMap((g) => roundFor([g.golfer_id], g.division_id!)),
  };
}

interface HoleScore {
  number: number;
  par: number;
  gross_score: number;
  net_score: number;
}

/** A team's round on a track: the sum of the N lowest scores on each hole (all of them for 0). */
function teamRound(
  data: TournamentData,
  teamId: number,
  trackId: number,
  rounds: HoleScore[][],
): TournamentTeamRound {
  const n = data.scramble ? 1 : data.bestball || rounds.length;
  const multiplier = data.scramble ? 1 : data.bestball || 1;
  const holes = rounds[0].map((hole) => {
    const scores = rounds.map((r) => r.find((h) => h.number === hole.number)!);
    const par = hole.par * multiplier;
    if (scores.some((h) => h.gross_score <= 0)) {
      return { number: hole.number, par, gross_score: null, net_score: null };
    }
    const best = (k: 'gross_score' | 'net_score') =>
      scores
        .map((h) => h[k])
        .sort((a, b) => a - b)
        .slice(0, n)
        .reduce((sum, s) => sum + s, 0);
    return {
      number: hole.number,
      par,
      gross_score: best('gross_score'),
      net_score: best('net_score'),
    };
  });
  const complete = holes.every((h) => h.gross_score !== null);
  const total = (k: 'gross_score' | 'net_score') =>
    complete ? holes.reduce((sum, h) => sum + h[k]!, 0) : null;
  const scored = holes.filter((h) => h.gross_score !== null);
  const soFar = (k: 'par' | 'gross_score' | 'net_score') =>
    scored.reduce((sum, h) => sum + h[k]!, 0);
  return {
    team_id: teamId,
    track_id: trackId,
    par: holes.reduce((sum, h) => sum + h.par, 0),
    holes,
    gross_score: total('gross_score'),
    net_score: total('net_score'),
    holes_complete: scored.map((h) => h.number),
    par_so_far: soFar('par'),
    gross_score_so_far: soFar('gross_score'),
    net_score_so_far: soFar('net_score'),
  };
}

export function tournamentPreview(tournamentId: number, input: TournamentInput): TournamentPreview {
  const data = tournament(tournamentId);
  const rounds = input.rounds.map((round) => {
    const tee = tees.find((t) => t.id === round.tee_id)!;
    const handicap = round.playing_handicap_override ?? handicapOn(round.golfer_ids, tee);
    const holes = round.holes.map((entered) => {
      const hole = tee.holes.find((h) => h.id === entered.hole_id)!;
      const handicapStrokes = strokes(hole.stroke_index, handicap);
      const max = 2 * hole.par + handicapStrokes;
      return {
        number: hole.number,
        par: hole.par,
        stroke_index: hole.stroke_index,
        gross_score: entered.gross_score,
        handicap_strokes: handicapStrokes,
        adjusted_gross_score: Math.min(entered.gross_score, max),
        net_score: entered.gross_score - handicapStrokes,
        max_gross_score: max,
        is_valid: entered.gross_score >= 1 && entered.gross_score <= max,
      };
    });
    return {
      team_id: round.team_id,
      golfer_ids: round.golfer_ids,
      track_id: round.track_id,
      tee_id: round.tee_id,
      playing_handicap: handicap,
      holes,
      is_valid: holes.every((h) => h.is_valid),
    };
  });
  const trackIds = [...new Set(rounds.map((r) => r.track_id))];
  return {
    tournament_id: tournamentId,
    rounds,
    team_rounds: trackIds.map((trackId) =>
      teamRound(
        data,
        rounds[0].team_id,
        trackId,
        rounds.filter((r) => r.track_id === trackId).map((r) => r.holes),
      ),
    ),
    is_valid: rounds.every((r) => r.is_valid),
  };
}

export function teamTrackRounds(tournamentId: number, teamId: number): TournamentTeamRound[] {
  const data = tournament(tournamentId);
  const posted: RoundData[] = data.teams.find((t) => t.id === teamId)?.rounds ?? [];
  const trackIds = [...new Set(posted.map((r) => r.track_id))];
  return trackIds.map((trackId) =>
    teamRound(
      data,
      teamId,
      trackId,
      posted.filter((r) => r.track_id === trackId).map((r) => r.holes),
    ),
  );
}
