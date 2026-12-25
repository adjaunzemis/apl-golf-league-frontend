import { Highlight } from '../highlight.model';

/** The page a highlight is shown on: it leaves out what the page already says. */
export type HighlightContext = 'flight' | 'tournament' | 'golfer' | 'team' | 'league';

/** The short tag in front of a highlight. */
export function highlightTag(highlight: Highlight): string {
  switch (highlight.kind) {
    case 'Hole in One':
      return 'Ace';
    case 'Low Gross Round':
      return 'Low round';
    case 'Low Net Round':
      return 'Low net';
    case 'Win Streak':
      return 'Streak';
    case 'Close Win':
      return 'Close win';
    default:
      return highlight.kind;
  }
}

/** The tag's colour: holes stand out, the rest are the page's accent. */
export function highlightSeverity(highlight: Highlight): 'success' | 'info' | 'warn' {
  switch (highlight.kind) {
    case 'Hole in One':
    case 'Albatross':
    case 'Eagle':
      return 'success';
    case 'Kudos':
      return 'warn';
    default:
      return 'info';
  }
}

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];

function count(n: number): string {
  return NUMBER_WORDS[n] ?? String(n);
}

function toPar(score: number, par: number): string {
  const diff = score - par;
  return diff === 0 ? 'even' : diff > 0 ? `+${diff}` : `${diff}`;
}

/** Whether the page already names the flight or tournament: its own page, or a team's. */
function eventShown(context: HighlightContext): boolean {
  return context === 'flight' || context === 'tournament' || context === 'team';
}

/**
 * Where it happened, unless the page says so already: "in week 6 of Monday Flight", or for a
 * playoff's last two weeks "in the final".
 */
function where(highlight: Highlight, context: HighlightContext): string {
  const round = highlight.details?.round;
  const week = round
    ? `the ${round.toLowerCase()}`
    : highlight.week
      ? `week ${highlight.week}`
      : '';
  const event = eventShown(context)
    ? ''
    : (highlight.flight_name ?? highlight.tournament_name ?? '');
  if (week && event) {
    return ` in ${week} of ${event}`;
  }
  if (week) {
    return ` in ${week}`;
  }
  return event ? ` at ${event}` : '';
}

/** A team, with its seed if it has one: "Par Breakers (seed 5)". */
function seeded(name: string, seed: number | null | undefined): string {
  return seed ? `${name} (seed ${seed})` : name;
}

/**
 * A highlight in words, e.g. "Emery Brooks shot 39 (+3), the week's low round" or "Pin Seekers
 * have won three straight". An officer's own highlight is their message.
 */
export function highlightText(highlight: Highlight, context: HighlightContext): string {
  const d = highlight.details ?? {};
  const who = highlight.golfer_name ?? highlight.team_name ?? 'A golfer';
  const place = where(highlight, context);
  switch (highlight.kind) {
    case 'Hole in One':
      return `${who} made a hole in one on hole ${d.hole}${place}`;
    case 'Albatross':
      return `${who} made an albatross on hole ${d.hole}, ${d.gross_score} on a par ${d.par}${place}`;
    case 'Eagle':
      return `${who} made an eagle on hole ${d.hole}, ${d.gross_score} on a par ${d.par}${place}`;
    case 'Low Gross Round':
    case 'Low Net Round': {
      const net = highlight.kind === 'Low Net Round';
      const score = (net ? d.net_score : d.gross_score) ?? 0;
      const low =
        (d.tied ?? 1) > 1
          ? `tied for the low ${net ? 'net' : 'round'}`
          : `the low ${net ? 'net' : 'round'}`;
      return `${who} shot ${net ? 'a net ' : ''}${score} (${toPar(score, d.par ?? score)}), ${low}${place}`;
    }
    case 'Win Streak': {
      const event =
        !eventShown(context) && highlight.flight_name ? ` in ${highlight.flight_name}` : '';
      return `${who} won ${count(d.wins ?? 0)} straight, weeks ${d.first_week} to ${d.last_week}${event}`;
    }
    case 'Upset':
      return `${seeded(who, d.seed)} upset ${seeded(d.opponent_name ?? 'a higher seed', d.opponent_seed)}, ${d.score} – ${d.opponent_score}${place}`;
    case 'Close Win':
      return `${who} edged ${d.opponent_name ?? 'their opponent'} ${d.score} – ${d.opponent_score}${place}`;
    default:
      return highlight.message ?? `${who}: ${highlight.kind.toLowerCase()}${place}`;
  }
}
