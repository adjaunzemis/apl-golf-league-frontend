import { MatchHoleResult, MatchProgress, MatchSummary } from 'src/app/shared/match.model';

/** Points as the league writes them: 3, 5.5. */
export function formatPoints(points: number): string {
  return Number.isInteger(points) ? String(points) : points.toFixed(1);
}

/** "Thru 5" when the complete holes run from the first hole on, else how many are in. */
export function thruLabel(holesComplete: number[], firstHole: number): string {
  if (holesComplete.length === 0) {
    return 'No holes yet';
  }
  const sorted = [...holesComplete].sort((a, b) => a - b);
  const inOrder = sorted.every((hole, i) => hole === firstHole + i);
  const last = sorted[sorted.length - 1] - firstHole + 1;
  return inOrder ? `Thru ${last}` : `${sorted.length} holes in`;
}

/**
 * Who leads the net total over the complete holes (lowest wins), and what it's worth: the 2 net
 * total points are added only at the end (#410).
 */
export function netLeadText(progress: MatchProgress, home: string, away: string): string {
  if (progress.holes_complete.length === 0) {
    return '';
  }
  const lead = progress.away_net_total - progress.home_net_total;
  if (lead === 0) {
    return 'Net totals are tied, 1 point each if it holds';
  }
  const leader = lead > 0 ? home : away;
  return `${leader} lead net total by ${Math.abs(lead)}, worth 2 points if it holds`;
}

/** A hole's winner as a mark: ▲ the home team (listed first), ▼ the away team, – a tie. */
export function winnerMark(result: MatchHoleResult | undefined): string {
  switch (result?.winner) {
    case 'Home':
      return '▲';
    case 'Away':
      return '▼';
    case 'Tie':
      return '–';
    default:
      return '';
  }
}

/** The holes on which a team gets strokes, e.g. "on holes 1, 4, 6, 9". */
export function strokeHoles(results: MatchHoleResult[], holeNumbers: number[], home: boolean) {
  const holes = results
    .map((result, i) => ({
      hole: holeNumbers[i],
      strokes: home ? result.home_team_handicap_strokes : result.away_team_handicap_strokes,
    }))
    .filter((h) => h.strokes > 0);
  const total = holes.reduce((sum, h) => sum + h.strokes, 0);
  return { total, holes: holes.map((h) => h.hole) };
}

/** Whether a match on the list has been posted: posted matches have points. */
export function isPosted(match: MatchSummary): boolean {
  return !!(match.home_score || match.away_score);
}
