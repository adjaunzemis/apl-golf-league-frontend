import { RoundData } from './round.model';

export interface MatchSummary {
  match_id: number;
  home_team_id: number;
  home_team_name: string;
  away_team_id: number;
  away_team_name: string;
  flight_name: string;
  week: number;
  home_score: number | null;
  away_score: number | null;
}

export interface MatchData {
  match_id: number;
  home_team_id: number;
  home_team_name: string;
  away_team_id: number;
  away_team_name: string;
  flight_name: string;
  week: number;
  home_score: number;
  away_score: number;
  rounds: RoundData[];
  /** Team gross, strokes, net and winner on each hole; empty until the match is scored */
  hole_results: MatchHoleResult[];
  /** The team with more points, or a tie; null until scored (backend #435) */
  winner: MatchWinner | null;
  /** The winning team; null for a tie or until scored */
  winner_team_id: number | null;
}

/** The server computes playing handicaps and match points (backend #433, #434). */
export interface MatchInput {
  match_id: number;
  flight_id: number;
  week: number;
  date_played: Date;
  rounds: RoundInput[];
}

/** Which team won a hole or a match, as the API sends it. */
export type MatchWinner = 'Home' | 'Away' | 'Tie';

/** A team's gross, handicap strokes and net on one hole of a match, and the hole's winner. */
export interface MatchHoleResult {
  home_team_gross_score: number;
  home_team_net_score: number;
  home_team_handicap_strokes: number;
  away_team_gross_score: number;
  away_team_net_score: number;
  away_team_handicap_strokes: number;
  winner: MatchWinner;
}

/** Rounds to preview as a match between two teams: `POST /matches/preview`. */
export interface MatchPreviewInput {
  home_team_id: number;
  away_team_id: number;
  date_played: Date;
  rounds: RoundInput[];
}

/** One hole of a previewed round, scored by the server. */
export interface HoleResultPreview {
  number: number;
  par: number;
  stroke_index: number;
  gross_score: number;
  handicap_strokes: number;
  adjusted_gross_score: number;
  net_score: number;
  max_gross_score: number;
  is_valid: boolean;
}

export interface MatchPreviewRound {
  team_id: number;
  golfer_ids: number[];
  tee_id: number;
  /** Null for a golfer without a handicap index */
  playing_handicap: number | null;
  holes: HoleResultPreview[];
  is_valid: boolean;
}

/**
 * What posting the rounds would give, without saving them. A gross score of 0 is a hole not yet
 * entered; points and the winner come only once every score is valid.
 */
/**
 * The match so far (backend #488), from the holes every golfer has a valid score on. The 2 net
 * total points are decided only at the end, so they aren't in the hole points: the net totals show
 * who leads it.
 */
export interface MatchProgress {
  holes_complete: number[];
  home_hole_points: number;
  away_hole_points: number;
  /** Over the complete holes, with team strokes */
  home_net_total: number;
  away_net_total: number;
}

export interface MatchPreview {
  match_id: number | null;
  rounds: MatchPreviewRound[];
  hole_results: MatchHoleResult[];
  is_valid: boolean;
  /** Missing from servers before backend #488, and until every golfer has a playing handicap */
  progress?: MatchProgress | null;
  home_score: number | null;
  away_score: number | null;
  winner: MatchWinner | null;
  winner_team_id: number | null;
}

// TODO: Move to Tournament model?
export interface TournamentInput {
  tournament_id: number;
  date_played: Date;
  rounds: RoundInput[];
}

// TODO: Move to Round model?
export interface RoundInput {
  team_id: number;
  golfer_ids: number[];
  /** A playing handicap set by hand, used in place of the server's (tournament rounds only). */
  playing_handicap_override?: number;
  course_id: number;
  track_id: number;
  tee_id: number;
  holes: HoleResultInput[];
}

// TODO: Move to HoleResult model?
export interface HoleResultInput {
  hole_id: number;
  gross_score: number;
}
