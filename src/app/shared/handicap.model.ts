export interface ScoringRecordRound {
  golfer_id: number;
  golfer_name: string;
  round_id: number | null;
  date_played: Date;
  round_type: string;
  scoring_type: string;
  course_name: string | null;
  track_name: string | null;
  tee_name: string | null;
  tee_par: number | null;
  tee_rating: number | null;
  tee_slope: number | null;
  playing_handicap: number | null;
  gross_score: number | null;
  adjusted_gross_score: number | null;
  net_score: number | null;
  score_differential: number;
  handicap_index: number | null;
}

/** Which of two teams a golfer plays for on a scorecard preview (backend #489). */
export type ScorecardSide = 'A' | 'B';

export interface ScorecardPreviewGolferInput {
  golfer_id: number;
  tee_id: number;
  /** Replaces the calculated playing handicap, e.g. one typed in for the card. */
  playing_handicap?: number | null;
  /** Give every golfer a side, or none. */
  side?: ScorecardSide | null;
}

/** One to four golfers from anywhere in the league, each on a tee of the same nine. */
export interface ScorecardPreviewInput {
  date_played: Date;
  golfers: ScorecardPreviewGolferInput[];
}

/** A golfer's strokes on a hole, and the most strokes the league allows there. */
export interface HolePlayingInfo {
  hole_id: number;
  number: number;
  par: number;
  stroke_index: number;
  handicap_strokes: number;
  max_strokes: number;
}

export interface ScorecardPreviewGolfer {
  golfer_id: number;
  golfer_name: string;
  handicap_index: number | null;
  /** The handicap used: the one given, or else the calculated one. */
  playing_handicap: number | null;
  /** From the handicap index; null without one. */
  calculated_playing_handicap: number | null;
  tee_id: number;
  tee_name: string;
  side: ScorecardSide | null;
  holes: HolePlayingInfo[];
}

/** Each side's team strokes on a hole, as in a match. */
export interface ScorecardSideHole {
  number: number;
  side_a_strokes: number;
  side_b_strokes: number;
}

/** Strokes for a printed card of any golfers, from `POST handicaps/scorecard-preview`. */
export interface ScorecardPreview {
  date_played: string;
  track_id: number;
  golfers: ScorecardPreviewGolfer[];
  /** Empty without sides. */
  side_holes: ScorecardSideHole[];
}

/** The most a playing handicap typed in for a card can be, as the API allows. */
export const PLAYING_HANDICAP_LIMITS = { min: -10, max: 54 } as const;
