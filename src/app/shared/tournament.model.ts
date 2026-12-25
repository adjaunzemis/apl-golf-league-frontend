import { DivisionCreate, DivisionData } from './division.model';
import { TeamGolferStatistics } from './golfer.model';
import { TournamentTeamData } from './team.model';
import { RoundData } from './round.model';
import { HoleResultPreview } from './match.model';

export interface TournamentData {
  id: number;
  year: number;
  name: string;
  date: Date;
  course_id: number;
  course: string;
  logo_url?: string;
  secretary?: string;
  secretary_email?: string;
  signup_start_date: Date;
  signup_stop_date: Date;
  members_entry_fee: number;
  non_members_entry_fee: number;
  divisions: DivisionData[];
  teams: TournamentTeamData[];
  shotgun: boolean;
  strokeplay: boolean;
  bestball: number;
  scramble: boolean;
  shamble: boolean;
  ryder_cup: boolean;
  individual: boolean;
  chachacha: boolean;
}

export interface TournamentInfo {
  id: number;
  year: number;
  name: string;
  date: Date;
  course: string;
  address?: string;
  phone?: string;
  logo_url?: string;
  secretary: string;
  secretary_email?: string;
  signup_start_date: Date;
  signup_stop_date: Date;
  members_entry_fee: number;
  non_members_entry_fee: number;
  shotgun: boolean;
  strokeplay: boolean;
  bestball: number;
  scramble: boolean;
  shamble: boolean;
  ryder_cup: boolean;
  individual: boolean;
  chachacha: boolean;
  num_teams: number;
}

export interface TournamentCreate {
  id?: number;
  name: string;
  year: number;
  course_id: number;
  logo_url: string;
  secretary: string;
  secretary_email: string;
  secretary_phone?: string;
  signup_start_date: Date;
  signup_stop_date: Date;
  date: Date;
  members_entry_fee: number;
  non_members_entry_fee: number;
  bestball: number;
  shotgun: boolean;
  strokeplay: boolean;
  scramble: boolean;
  shamble: boolean;
  individual: boolean;
  ryder_cup: boolean;
  chachacha: boolean;
  locked?: boolean;
  divisions: DivisionCreate[];
}

export interface TournamentDivision {
  id: number;
  tournament_id: number;
  name: string;
  gender: string;
  primary_track_id: number;
  primary_track_name: string;
  primary_tee_id: number;
  primary_tee_name: string;
  primary_tee_par: number;
  primary_tee_rating: number;
  primary_tee_slope: number;
  secondary_track_id: number;
  secondary_track_name: string;
  secondary_tee_par: number;
  secondary_tee_id: number;
  secondary_tee_name: string;
  secondary_tee_rating: number;
  secondary_tee_slope: number;
}

export interface TournamentTeamGolfer {
  golfer_id: number;
  name: string;
  role: string;
  division: string;
  handicap_index?: number;
  email?: string;
}

export type TournamentFreeAgentGolfer = TournamentTeamGolfer;

export interface TournamentTeam {
  tournament_id: number;
  team_id: number;
  name: string;
  golfers: TournamentTeamGolfer[];
  rounds?: RoundData[];
}

export interface TournamentStandingsTeam {
  team_id: number;
  team_name: string;
  gross_score: number;
  net_score: number;
  position: string;
}

export interface TournamentStandingsGolfer {
  golfer_id: number;
  golfer_name: string;
  golfer_playing_handicap: number;
  gross_score: number;
  net_score: number;
  position: string;
}

export interface TournamentStandings {
  tournament_id: number;
  teams: TournamentStandingsTeam[];
  golfers: TournamentStandingsGolfer[];
}

export interface TournamentStatistics {
  tournament_id: number;
  golfers: TeamGolferStatistics[];
}

/** A hole's handicap strokes and the most strokes allowed on it for a playing handicap. */
export interface HolePlayingInfo {
  hole_id: number;
  number: number;
  par: number;
  stroke_index: number;
  handicap_strokes: number;
  max_strokes: number;
}

/**
 * A round to enter on a tournament team's scorecard: one golfer (or the whole team, in a
 * scramble) on one tee, with the playing handicap the server computed.
 */
export interface TournamentScorecardRound {
  golfer_ids: number[];
  golfer_names: string[];
  division_id: number;
  course_id: number;
  track_id: number;
  tee_id: number;
  playing_handicap: number;
  holes: HolePlayingInfo[];
}

/** A blank scorecard for a tournament team, from `GET /tournaments/{id}/teams/{team_id}/scorecard`. */
export interface TournamentTeamScorecard {
  tournament_id: number;
  team_id: number;
  team_name: string;
  date_played: Date;
  rounds: TournamentScorecardRound[];
}

export interface TournamentPreviewRound {
  team_id: number;
  golfer_ids: number[];
  track_id: number;
  tee_id: number;
  playing_handicap: number;
  holes: HoleResultPreview[];
  is_valid: boolean;
}

/** A team's score on a hole; null until every round on the track has one. */
export interface TournamentTeamHole {
  number: number;
  /** N x par for best-N, otherwise the hole's par. */
  par: number;
  gross_score: number | null;
  net_score: number | null;
}

/** A team's round on one track under the tournament's format (best-N, scramble or sum). */
export interface TournamentTeamRound {
  team_id: number;
  track_id: number;
  par: number;
  holes: TournamentTeamHole[];
  gross_score: number | null;
  net_score: number | null;
  /** The holes with a team score so far, and their totals (backend#488; absent before it). */
  holes_complete?: number[];
  par_so_far?: number;
  gross_score_so_far?: number;
  net_score_so_far?: number;
}

/** What posting rounds would give, from `POST /tournaments/{id}/rounds/preview`. */
export interface TournamentPreview {
  tournament_id: number;
  rounds: TournamentPreviewRound[];
  team_rounds: TournamentTeamRound[];
  is_valid: boolean;
}
