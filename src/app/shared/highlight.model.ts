/**
 * Highlights (backend #479): notable moments on the league's pages, stored by the API. Automatic
 * ones (eagles, low rounds, streaks) come from posted scores and are worded here, from `kind` and
 * `details`; an officer's own (kudos) carry a `message`.
 */

/** The API's labels for `HighlightKind`. */
export type HighlightKind =
  | 'Hole in One'
  | 'Albatross'
  | 'Eagle'
  | 'Low Gross Round'
  | 'Low Net Round'
  | 'Win Streak'
  | 'Upset'
  | 'Close Win'
  | 'Kudos';

export type HighlightSource = 'Auto' | 'Manual';

/** What a highlight is about, and so which pages show it. Only `year` means league-wide. */
export interface HighlightScope {
  year: number;
  golfer_id?: number | null;
  team_id?: number | null;
  flight_id?: number | null;
  tournament_id?: number | null;
  match_id?: number | null;
  round_id?: number | null;
  week?: number | null;
}

/**
 * Each kind's `details`: holes give the hole, its par and the score; low rounds the score, the
 * par and how many tied; streaks the wins and their weeks. Playoff upsets and close wins (backend
 * #487) give the winner's and the loser's points and seeds, and the loser.
 */
export interface HighlightDetails {
  hole?: number;
  par?: number;
  gross_score?: number;
  net_score?: number;
  tied?: number;
  wins?: number;
  first_week?: number;
  last_week?: number;
  score?: number;
  opponent_score?: number;
  margin?: number;
  seed?: number | null;
  opponent_seed?: number | null;
  opponent_team_id?: number;
  opponent_name?: string;
  /** In a playoff flight's last two weeks: "Final" or "Semifinals" (backend #502). */
  round?: string;
}

export interface Highlight extends HighlightScope {
  id: number;
  kind: HighlightKind;
  source: HighlightSource;
  /** The day it happened, `YYYY-MM-DD`. */
  occurred_on: string;
  details: HighlightDetails;
  message: string | null;
  hidden: boolean;
  created_at: string;
  golfer_name?: string | null;
  team_name?: string | null;
  flight_name?: string | null;
  tournament_name?: string | null;
}

/** An officer's own highlight. */
export interface HighlightCreate extends HighlightScope {
  message: string;
  occurred_on?: string;
}

export interface HighlightUpdate {
  message?: string;
  hidden?: boolean;
}

/** Which highlights to list: those pointing at all the given ids. */
export interface HighlightQuery {
  year?: number;
  golfer_id?: number;
  team_id?: number;
  flight_id?: number;
  tournament_id?: number;
  /** Officers only: hidden ones too, so they can show them again. */
  include_hidden?: boolean;
  limit?: number;
}

/** The longest message the API takes. */
export const HIGHLIGHT_MESSAGE_MAX_LENGTH = 500;
