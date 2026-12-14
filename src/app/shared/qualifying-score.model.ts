export enum QualifyingScoreType {
  QUALIFYING_ROUND = 'QUALIFYING_ROUND',
  OFFICIAL_HANDICAP_INDEX = 'OFFICIAL_HANDICAP_INDEX',
}

export interface QualifyingScore {
  golfer_id: number;
  year: number;
  type: QualifyingScoreType | string;
  score_differential: number;
  date_updated: Date;
  date_played?: Date;
  course_name?: string;
  track_name?: string;
  tee_name?: string;
  tee_gender?: string;
  tee_par?: number;
  tee_rating?: number;
  tee_slope?: number;
  gross_score?: number;
  adjusted_gross_score?: number;
  comment?: string;
}

/** A day as `YYYY-MM-DD`, the calendar day of a local date: the server stores midnight Eastern. */
export function calendarDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export interface QualifyingHoleInput {
  par: number;
  gross_score: number;
}

/** A qualifying round as played; the server computes the adjusted score and differential (#362). */
export interface QualifyingRoundInput {
  golfer_id: number;
  /** `YYYY-MM-DD` */
  date_played: string;
  course_name: string;
  track_name: string;
  tee_name: string;
  tee_gender: string;
  tee_rating: number;
  tee_slope: number;
  holes: QualifyingHoleInput[];
  comment?: string | null;
}

export interface QualifyingHolePreview {
  number: number;
  par: number;
  gross_score: number;
  adjusted_gross_score: number;
  max_score: number;
}

/** What posting a qualifying round would store, from `POST handicaps/qualifying-score/preview`. */
export interface QualifyingRoundPreview {
  golfer_id: number;
  year: number;
  date_played: string;
  tee_par: number;
  gross_score: number;
  adjusted_gross_score: number;
  score_differential: number;
  holes: QualifyingHolePreview[];
}

/** An official handicap index, which the server stores as two half scores. */
export interface OfficialHandicapIndexInput {
  golfer_id: number;
  handicap_index: number;
  /** `YYYY-MM-DD` */
  date_played: string;
  comment?: string | null;
}
