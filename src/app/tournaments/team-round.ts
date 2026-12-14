import { RoundData } from '../shared/round.model';
import { TournamentTeamRound } from '../shared/tournament.model';

/**
 * A team's score line on a track, from the server's team round (#361): the hole details come
 * from one of the team's rounds on the track, the par and scores from the team round. A hole
 * without a team score yet shows 0. Handicap strokes are shown only for a scramble, whose one
 * round is the team's.
 */
export function teamScoreRound(
  team: TournamentTeamRound,
  trackRound: RoundData,
  name: string,
  scramble: boolean,
): RoundData {
  return {
    ...trackRound,
    round_id: -1,
    golfer_id: -1,
    golfer_name: name,
    golfer_playing_handicap: scramble ? trackRound.golfer_playing_handicap : undefined,
    tee_par: team.par,
    gross_score: team.gross_score ?? 0,
    adjusted_gross_score: 0,
    net_score: team.net_score ?? 0,
    holes: trackRound.holes.map((hole) => {
      const teamHole = team.holes.find((h) => h.number === hole.number);
      return {
        ...hole,
        hole_result_id: -1,
        round_id: -1,
        par: teamHole?.par ?? hole.par,
        handicap_strokes: scramble ? hole.handicap_strokes : 0,
        gross_score: teamHole?.gross_score ?? 0,
        adjusted_gross_score: 0,
        net_score: teamHole?.net_score ?? 0,
      };
    }),
  };
}
